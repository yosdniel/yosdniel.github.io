/**
 * ============================================================
 * MINDHUB PORTAL API v3 (auth, OTP, perangkat, sesi, keamanan)
 * Runtime : Vercel Serverless Functions
 * File    : api/config.js   (modul pendukung: api/_lib/*)
 * Migrasi : supabase/migrations/20261210_auth_hardening.sql
 *
 * Action POST (field "action"):
 *   Publik : login, refresh, register, verify_email, resend_verification,
 *            forgot_password, reset_password
 *   Sesi   : me, logout, logout_all, sessions, activity,
 *            change_password_otp, change_password, change_email_otp, change_email,
 *            link_device, unlink_device, list_devices, device_label
 * GET     : konfigurasi publik Supabase, atau ?health=1 (status layanan)
 * ============================================================
 */
import {
  API_VERSION, MAX_DEVICES_PER_ACCOUNT, ApiError, V, cleanStr, sendJson, sendError, applyCors, clientIp, userAgent,
  getSupabaseAdmin, getSupabaseUrl, getJwtSecret, isMissingTable, normalizeDeviceIds,
  hashPasswordCanonical, verifyPassword, enforceLimit, recordAttempt, clearAttempts,
  issueOtp, checkOtp, createSession, signAccessToken, rotateRefresh, authenticate, logActivity, bestEffort, ACCESS_TTL
} from './_lib/core.js';
import * as F from './_lib/features.js';
import * as SUP from './_lib/support.js';
import * as PRO from './_lib/pro.js';
import * as INT from './_lib/integrity.js';
import * as SL from './_lib/shortlinks.js';
import * as BDG from './_lib/badges.js';
import * as FORUM from './_lib/forum.js';
import * as FDM from './_lib/forum-dm.js';
import * as FX from './_lib/forum-x.js';
import * as OPS from './_lib/ops.js';
import { mailVerification, mailReset, mailChangeEmail, mailWelcome, mailSecurity } from './_lib/mail.js';

const GENERIC_SENT = 'Jika email terdaftar, kode telah dikirim.';

// ============================================================
// HELPER DATA
// ============================================================
const roleOf = u => String(u.role || 'user').toLowerCase();

function publicUser(u, deviceIds, limitInfo = null) {
  const maxDev = typeof limitInfo === 'number' ? limitInfo : (limitInfo?.max_devices || MAX_DEVICES_PER_ACCOUNT);
  return {
    id: u.id, uuid: u.uuid || u.uid || null, uid: u.uuid || u.uid || null, username: u.username, email: u.email,
    role: roleOf(u), avatar_url: u.avatar_url || null, email_verified: u.email_verified ?? u.is_verified ?? null, verified: !!u.verified,
    device_ids: deviceIds, max_devices: maxDev, device_tier: limitInfo?.tier || (maxDev <= 3 ? 'personal' : maxDev <= 5 ? 'keluarga' : maxDev <= 10 ? 'tim' : 'kustom'),
    device_limit_note: limitInfo?.note || '', expired_at: u.expired_at || null,
    created_at: u.created_at || null, last_active: u.last_active || null
  };
}

async function findUser(sb, identifier) {
  const raw = cleanStr(identifier, 254);
  const low = raw.toLowerCase();
  let q = sb.from('user_accounts').select('*');
  if (/^\d{6}$/.test(raw)) q = q.eq('uuid', raw);
  else if (low.includes('@')) q = q.eq('email', low);
  else q = q.eq('username', low);
  const { data, error } = await q.limit(1).maybeSingle();
  if (error) { console.error('findUser:', error); throw new ApiError(500, 'DB_ERROR', 'Gagal memeriksa akun ke database.'); }
  return data;
}

async function getUserById(sb, id) {
  const { data, error } = await sb.from('user_accounts').select('*').eq('id', id).maybeSingle();
  if (error || !data) throw new ApiError(404, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');
  return data;
}

function devicePatch(user, ids) {
  const p = { last_active: new Date().toISOString() };
  if ('device_ids' in user) p.device_ids = ids;
  if ('device_id' in user) p.device_id = ids[0] || null;
  return p;
}

/** Pastikan device milik akun ini. Mengembalikan lisensi (atau null bila belum ada). */
async function claimLicense(sb, { deviceId, user, isUnlink = false, allowCreate = false }) {
  const now = new Date().toISOString();
  const { data: lic, error } = await sb.from('licenses').select('id, device_id, user_id, status, exp_date')
    .eq('device_id', deviceId).maybeSingle();
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memeriksa tabel licenses.');
  const isDev = roleOf(user) === 'developer';
  const ownedByOther = lic && lic.user_id != null && String(lic.user_id) !== String(user.id);
  if (ownedByOther && !isDev) {
    throw new ApiError(409, 'DEVICE_OWNED', `Device ID ${deviceId} sudah ditautkan ke akun lain.`);
  }
  if (lic) {
    const { data, error: uErr } = await sb.from('licenses').update({ user_id: isUnlink ? null : user.id, updated_at: now })
      .eq('id', lic.id).select('id, device_id, user_id, status, exp_date').maybeSingle();
    if (uErr) throw new ApiError(500, 'DB_ERROR', 'Gagal memperbarui lisensi.');
    return data;
  }
  if (!isUnlink && allowCreate) {
    const { data, error: iErr } = await sb.from('licenses').insert({
      device_id: deviceId, user_id: user.id, client_name: user.username || null, status: 'inactive', created_at: now, updated_at: now
    }).select('id, device_id, user_id, status, exp_date').maybeSingle();
    if (iErr) throw new ApiError(500, 'DB_ERROR', 'Gagal mendaftarkan device_id ke licenses.');
    return data;
  }
  return null;
}

async function touchDevice(sb, userId, deviceId, label) {
  try {
    const row = { user_id: String(userId), device_id: deviceId, last_seen: new Date().toISOString() };
    if (label) row.label = label;
    await sb.from('user_devices').upsert(row, { onConflict: 'user_id,device_id' });
  } catch (e) { /* tabel opsional */ }
}

function parseUserAgent(ua) {
  const s = String(ua || '');
  if (!s) return { browser: 'Tidak diketahui', os: 'Tidak diketahui', device_type: 'Desktop' };
  let browser = 'Browser';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(s)) browser = 'Opera';
  else if (/Chrome\/|CriOS\//i.test(s)) browser = 'Chrome';
  else if (/Firefox\/|FxiOS\//i.test(s)) browser = 'Firefox';
  else if (/Safari\//i.test(s) && !/Chrome/i.test(s)) browser = 'Safari';
  else if (/Tampermonkey|Violentmonkey|Userscript/i.test(s)) browser = 'Userscript';
  let os = 'Lainnya';
  if (/Windows/i.test(s)) os = 'Windows';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(s)) os = 'macOS';
  else if (/Linux/i.test(s)) os = 'Linux';
  const device_type = /Mobi|Android|iPhone/i.test(s) ? 'Mobile' : (/iPad|Tablet/i.test(s) ? 'Tablet' : 'Desktop');
  return { browser, os, device_type };
}

async function recordDeviceHistory(sb, userId, deviceId, patch = {}) {
  if (!userId || !deviceId) return;
  try {
    const key = 'devhist:' + userId;
    const cur = await F.getSetting(sb, key, []);
    const list = Array.isArray(cur) ? cur.filter(x => x && x.device_id) : [];
    const now = new Date().toISOString();
    const cleanPatch = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    const idx = list.findIndex(x => x.device_id === deviceId);
    const prev = idx >= 0 ? list[idx] : { device_id: deviceId, first_seen: now };
    const next = { ...prev, ...cleanPatch, device_id: deviceId, first_seen: prev.first_seen || now, last_seen: cleanPatch.last_seen || now };
    if (idx >= 0) list[idx] = next;
    else list.unshift(next);
    await F.setSetting(sb, key, list.slice(0, 30), 'system');
  } catch { /* best effort */ }
}

async function revokeSessions(sb, userId, exceptSid = null) {
  try {
    let q = sb.from('auth_sessions').update({ revoked_at: new Date().toISOString() }).eq('user_id', String(userId)).is('revoked_at', null);
    if (exceptSid) q = q.neq('id', exceptSid);
    await q;
  } catch (e) { /* best effort */ }
}

async function notify(user, kind, info) {
  if (!user?.email) return;
  await bestEffort(mailSecurity({ to: user.email, username: user.username, kind, info }), 6000);
}

// ============================================================
// AKSI PUBLIK
// ============================================================
let _dummy = null;
async function dummyHash() { if (!_dummy) { const bc = (await import('bcryptjs')).default; _dummy = bc.hashSync('ms-dummy-' + Math.random(), 10); } return _dummy; }
async function aLogin(req, body, sb) {
  const identifier = cleanStr(body.username || body.email || body.identifier, 254);
  const password = String(body.password || '');
  const deviceId = cleanStr(body.device_id || body.deviceId, 64).toUpperCase();
  if (!identifier || !password) throw new ApiError(400, 'VALIDATION', 'Username dan password wajib diisi.');

  const ip = clientIp(req);
  const idKey = identifier.toLowerCase();
  // Kunci per (akun + jaringan) agar orang lain tidak bisa mengunci akun korban; batas per akun lebih longgar menahan serangan terdistribusi.
  const pairKey = idKey + '|' + ip;
  // Ketiga batas dihitung paralel (tetap sebelum verifikasi password).
  await Promise.all([
    enforceLimit(sb, 'login_ip', ip, 30, 600, 'Terlalu banyak percobaan login dari jaringan ini. Coba lagi dalam 10 menit.'),
    enforceLimit(sb, 'login_fail', pairKey, 5, 900, 'Terlalu banyak salah password dari jaringan ini. Coba lagi dalam 15 menit.'),
    enforceLimit(sb, 'login_fail_acct', idKey, 30, 3600, 'Akun ini menerima terlalu banyak percobaan login. Coba lagi dalam 1 jam atau gunakan Lupa Password.')
  ]);
  const [user] = await Promise.all([findUser(sb, identifier), recordAttempt(sb, 'login_ip', ip)]);
  // Akun tak ada tetap memakan waktu verifikasi yang sama (cegah enumerasi lewat waktu respons).
  const check = user ? await verifyPassword(password, user.password_hash || user.password) : (await verifyPassword(password, await dummyHash()), { ok: false });
  if (!user || !check.ok) {
    await recordAttempt(sb, 'login_fail', pairKey);
    await recordAttempt(sb, 'login_fail_acct', idKey);
    throw new ApiError(401, 'AUTH_INVALID', 'Username atau password salah.');
  }
  await clearAttempts(sb, 'login_fail', pairKey);
  const [, lim] = await Promise.all([OPS.assertNotMaintenance(sb, user.role, cleanStr(body.client, 20)), OPS.getDeviceLimitInfo(sb, user)]);
  if (body.client === 'userscript' || req.headers['x-ms-integrity'] || req.headers['x-ms-version']) {
    const g = await INT.evaluateClient(sb, req, { deviceId, role: user.role, kind: 'userscript' });
    if (g.blocked) throw new ApiError(403, 'CLIENT_HOLD', g.message, { reason: g.reason, update_url: g.policy.update_url });
  }

  if ((user.email_verified ?? user.is_verified) === false) {
    throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Akun belum diverifikasi. Silakan verifikasi email Anda.', { email: user.email });
  }

  // Upgrade otomatis hash lama (tanpa salt / teks polos) ke format kanonik.
  const patch = {};
  if (check.legacy && 'password_hash' in user) patch.password_hash = hashPasswordCanonical(password);

  // Login dari browser/jaringan yang belum pernah dipakai akun ini: kirim peringatan (bukan pemblokiran).
  const ua = userAgent(req);
  let unfamiliar = false;
  try {
    const { data: prev } = await sb.from('auth_sessions').select('ip,user_agent').eq('user_id', String(user.id)).order('created_at', { ascending: false }).limit(30);
    unfamiliar = (prev || []).length > 0 && !prev.some(s => s.ip === ip && s.user_agent === ua);
  } catch { /* tabel opsional: abaikan */ }

  const maxDevices = lim.max_devices;
  let deviceIds = normalizeDeviceIds(user.device_ids ?? user.device_id, maxDevices);
  let newDevice = false;
  if (deviceId && V.deviceId(deviceId) && !deviceIds.includes(deviceId) && deviceIds.length < maxDevices) {
    try {
      const lic = await claimLicense(sb, { deviceId, user, allowCreate: false });
      if (lic) { deviceIds = [...deviceIds, deviceId]; newDevice = true; }
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'DEVICE_OWNED')) console.warn('login claim:', e.message);
    }
  } else if (deviceId && deviceIds.includes(deviceId)) {
    try { await claimLicense(sb, { deviceId, user }); } catch (e) { console.warn('login sync:', e.message); }
  }

  const linked = !!(deviceId && deviceIds.includes(deviceId));
  // Penulisan setelah login saling independen: dijalankan paralel.
  const [, , sess] = await Promise.all([
    sb.from('user_accounts').update({ ...devicePatch(user, deviceIds), ...patch }).eq('id', user.id).then(() => null, e => console.warn('login update:', e.message)),
    linked ? touchDevice(sb, user.id, deviceId) : null,
    createSession(sb, req, user, deviceId),
    linked ? recordDeviceHistory(sb, user.id, deviceId, { linked_now: true, last_ip: ip, last_ua: userAgent(req) }) : null,
    logActivity(sb, req, user.id, 'login', { device_id: deviceId || null })
  ]);
  const { sid, refresh } = sess;
  const token = signAccessToken(user, deviceIds, sid);
  if (newDevice) await notify(user, 'device_linked', { device_id: deviceId, ip });
  if (unfamiliar) await notify(user, 'new_login', { ip });

  return { status: 200, body: { success: true, message: 'Login berhasil.', token, refresh_token: refresh, expires_in: ACCESS_TTL, user: publicUser(user, deviceIds, lim) } };
}

async function aRefresh(req, body, sb) {
  const rt = cleanStr(body.refresh_token, 200);
  if (!rt) throw new ApiError(400, 'VALIDATION', 'refresh_token wajib diisi.');
  const { session, refresh } = await rotateRefresh(sb, rt);
  const user = await getUserById(sb, session.user_id);
  const lim = await OPS.getDeviceLimitInfo(sb, user);
  const ids = normalizeDeviceIds(user.device_ids ?? user.device_id, lim.max_devices);
  return { status: 200, body: { success: true, token: signAccessToken(user, ids, session.id), refresh_token: refresh, expires_in: ACCESS_TTL, user: publicUser(user, ids, lim) } };
}

async function limitOtp(sb, req, email) {
  await enforceLimit(sb, 'otp_ip', clientIp(req), 15, 3600, 'Terlalu banyak permintaan kode dari jaringan ini. Coba lagi nanti.');
  await enforceLimit(sb, 'otp_mail', email, 6, 3600, 'Terlalu banyak permintaan kode untuk email ini. Coba lagi dalam 1 jam.');
  await recordAttempt(sb, 'otp_ip', clientIp(req));
  await recordAttempt(sb, 'otp_mail', email);
}

async function aRegister(req, body, sb) {
  const username = cleanStr(body.username, 40).toLowerCase();
  const email = cleanStr(body.email, 254).toLowerCase();
  const password = String(body.password || '');
  if (!V.username(username)) throw new ApiError(400, 'VALIDATION', 'Username 3-24 karakter (huruf kecil, angka, underscore).');
  if (!V.email(email)) throw new ApiError(400, 'VALIDATION', 'Format email tidak valid.');
  if (!V.password(password)) throw new ApiError(400, 'WEAK_PASSWORD', 'Password minimal 8 karakter dan mengandung huruf serta angka.');
  await limitOtp(sb, req, email);

  const [{ data: byU }, { data: byE }] = await Promise.all([
    sb.from('user_accounts').select('id').eq('username', username).limit(1),
    sb.from('user_accounts').select('id,email_verified').eq('email', email).limit(1)
  ]);
  if (byU && byU.length) throw new ApiError(409, 'USERNAME_TAKEN', 'Username sudah dipakai.');
  if (byE && byE.length) throw new ApiError(409, 'EMAIL_TAKEN', 'Email sudah terdaftar.');

  const now = new Date().toISOString();
  const uuid = String(100000 + Math.floor(Math.random() * 900000));
  const { data: created, error } = await sb.from('user_accounts').insert({
    uuid, username, email, password_hash: hashPasswordCanonical(password), role: 'user',
    email_verified: false, created_at: now, last_active: now
  }).select('id').maybeSingle();
  if (error) {
    console.error('register insert:', error);
    throw new ApiError(500, 'DB_ERROR', 'Gagal membuat akun.');
  }
  try {
    const code = await issueOtp(sb, { purpose: 'verify', email, userId: created?.id });
    await mailVerification({ to: email, code, username });
  } catch (e) {
    if (created?.id) await sb.from('user_accounts').delete().eq('id', created.id);
    throw e;
  }
  return { status: 200, body: { success: true, message: 'Kode verifikasi dikirim ke email Anda.', email } };
}

async function aVerifyEmail(req, body, sb) {
  const email = cleanStr(body.email, 254).toLowerCase();
  const code = cleanStr(body.code, 6);
  if (!V.email(email) || !V.otp(code)) throw new ApiError(400, 'VALIDATION', 'Email dan kode 6 digit wajib diisi.');
  await enforceLimit(sb, 'otp_verify_ip', clientIp(req), 30, 900);
  await recordAttempt(sb, 'otp_verify_ip', clientIp(req));
  await checkOtp(sb, { purpose: 'verify', email, code });
  const { data: u, error } = await sb.from('user_accounts').update({ email_verified: true }).eq('email', email).select('id,username,email').maybeSingle();
  if (error || !u) throw new ApiError(404, 'USER_NOT_FOUND', 'Akun tidak ditemukan.');
  await logActivity(sb, req, u.id, 'email_verified');
  await bestEffort(mailWelcome({ to: u.email, username: u.username }), 5000);
  return { status: 200, body: { success: true, message: 'Email terverifikasi. Silakan login.' } };
}

async function aResendVerification(req, body, sb) {
  const email = cleanStr(body.email, 254).toLowerCase();
  if (!V.email(email)) throw new ApiError(400, 'VALIDATION', 'Format email tidak valid.');
  await limitOtp(sb, req, email);
  const { data: u } = await sb.from('user_accounts').select('id,username,email,email_verified').eq('email', email).maybeSingle();
  if (u && u.email_verified === false) {
    const code = await issueOtp(sb, { purpose: 'verify', email, userId: u.id });
    await mailVerification({ to: email, code, username: u.username });
  }
  return { status: 200, body: { success: true, message: GENERIC_SENT } };
}

async function aForgotPassword(req, body, sb) {
  const email = cleanStr(body.email, 254).toLowerCase();
  if (!V.email(email)) throw new ApiError(400, 'VALIDATION', 'Format email tidak valid.');
  await limitOtp(sb, req, email);
  const { data: u } = await sb.from('user_accounts').select('id,username,email').eq('email', email).maybeSingle();
  if (u) {
    try {
      const code = await issueOtp(sb, { purpose: 'reset', email, userId: u.id });
      await mailReset({ to: email, code, username: u.username });
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'OTP_COOLDOWN')) throw e; // cooldown tetap disamarkan
    }
  }
  return { status: 200, body: { success: true, message: GENERIC_SENT } };
}

async function aResetPassword(req, body, sb) {
  const email = cleanStr(body.email, 254).toLowerCase();
  const code = cleanStr(body.code, 6);
  const np = String(body.new_password || '');
  if (!V.email(email) || !V.otp(code)) throw new ApiError(400, 'VALIDATION', 'Email dan kode 6 digit wajib diisi.');
  if (!V.password(np)) throw new ApiError(400, 'WEAK_PASSWORD', 'Password minimal 8 karakter dan mengandung huruf serta angka.');
  await enforceLimit(sb, 'otp_verify_ip', clientIp(req), 30, 900);
  await recordAttempt(sb, 'otp_verify_ip', clientIp(req));
  await checkOtp(sb, { purpose: 'reset', email, code });
  const { data: u, error } = await sb.from('user_accounts').update({ password_hash: hashPasswordCanonical(np) })
    .eq('email', email).select('*').maybeSingle();
  if (error || !u) throw new ApiError(404, 'USER_NOT_FOUND', 'Akun tidak ditemukan.');
  await clearAttempts(sb, 'login_fail_acct', String(u.username).toLowerCase());
  await revokeSessions(sb, u.id);
  await logActivity(sb, req, u.id, 'password_reset');
  await notify(u, 'password_changed', { ip: clientIp(req) });
  return { status: 200, body: { success: true, message: 'Password berhasil diperbarui. Silakan login.' } };
}

// ============================================================
// AKSI BERSESI
// ============================================================
async function aMe(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const lim = await OPS.getDeviceLimitInfo(sb, user);
  const ids = normalizeDeviceIds(user.device_ids ?? user.device_id, lim.max_devices);
  const devices = await buildDevices(sb, user, ids);
  return { status: 200, body: { success: true, user: publicUser(user, ids, lim), devices } };
}

async function buildDevices(sb, user, ids) {
  if (!ids.length) return [];
  const [{ data: lics }, { data: labels }] = await Promise.all([
    sb.from('licenses').select('device_id,status,exp_date,sppg_name').in('device_id', ids),
    sb.from('user_devices').select('device_id,label,last_seen').eq('user_id', String(user.id)).in('device_id', ids)
  ]);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  return ids.map(id => {
    const l = (lics || []).find(x => x.device_id === id) || {};
    const d = (labels || []).find(x => x.device_id === id) || {};
    let status = l.status || 'inactive';
    if (status === 'active' && l.exp_date && String(l.exp_date).slice(0, 10) < today) status = 'expired';
    const left = l.exp_date ? Math.ceil((new Date(String(l.exp_date).slice(0, 10)) - new Date(today)) / 86400000) : null;
    return { device_id: id, label: d.label || null, sppg_name: l.sppg_name || null, last_seen: d.last_seen || null, status, exp_date: l.exp_date || null, days_left: left };
  });
}

async function aListDevices(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const lim = await OPS.getDeviceLimitInfo(sb, user);
  const ids = normalizeDeviceIds(user.device_ids ?? user.device_id, lim.max_devices);
  return { status: 200, body: { success: true, devices: await buildDevices(sb, user, ids), max_devices: lim.max_devices, tier: lim.tier, tier_name: lim.tier_name || '', note: lim.note } };
}

async function aDeviceLabel(req, body, sb, auth) {
  const deviceId = cleanStr(body.device_id, 64).toUpperCase();
  const label = cleanStr(body.label, 32);
  if (!V.label(label)) throw new ApiError(400, 'VALIDATION', 'Nama perangkat 1-32 karakter.');
  const user = await getUserById(sb, auth.sub);
  const lim = await OPS.getDeviceLimitInfo(sb, user);
  const ids = normalizeDeviceIds(user.device_ids ?? user.device_id, lim.max_devices);
  if (!ids.includes(deviceId)) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device ID tidak terdaftar pada akun ini.');
  const { error } = await sb.from('user_devices').upsert({ user_id: String(user.id), device_id: deviceId, label }, { onConflict: 'user_id,device_id' });
  if (error) throw new ApiError(isMissingTable(error) ? 503 : 500, isMissingTable(error) ? 'MIGRATION_REQUIRED' : 'DB_ERROR', 'Gagal menyimpan nama perangkat.');
  await recordDeviceHistory(sb, user.id, deviceId, { label, linked_now: true });
  return { status: 200, body: { success: true, message: 'Nama perangkat disimpan.', device_id: deviceId, label } };
}

async function aDeviceBinding(req, body, sb, auth) {
  const action = String(body.action).toLowerCase();
  const isUnlink = action === 'unlink_device';
  const deviceId = cleanStr(body.device_id || body.deviceId, 64).toUpperCase();
  if (!deviceId) throw new ApiError(400, 'VALIDATION', `Device ID wajib diisi untuk proses ${isUnlink ? 'unlink' : 'link'}.`);
  if (!V.deviceId(deviceId)) throw new ApiError(400, 'VALIDATION', 'Format Device ID tidak valid.');

  const user = await getUserById(sb, auth.sub);
  const lim = await OPS.getDeviceLimitInfo(sb, user);
  const maxDevices = lim.max_devices;
  let ids = normalizeDeviceIds(user.device_ids ?? user.device_id, maxDevices);

  if (isUnlink) {
    if (!ids.includes(deviceId)) throw new ApiError(400, 'DEVICE_NOT_FOUND', `Device ID ${deviceId} tidak terdaftar pada akun ini.`, { device_ids: ids });
    ids = ids.filter(i => i !== deviceId);
  } else if (!ids.includes(deviceId)) {
    if (ids.length >= maxDevices) {
      throw new ApiError(400, 'DEVICE_LIMIT', `Batas maksimal ${maxDevices} Device ID telah tercapai (${ids.join(', ')}). Unlink salah satu perangkat terlebih dahulu.`, { device_ids: ids, max_devices: maxDevices });
    }
    ids.push(deviceId);
  }

  // Cek kepemilikan lisensi SEBELUM mengubah akun.
  const license = await claimLicense(sb, { deviceId, user, isUnlink, allowCreate: !isUnlink });
  const { data: updated, error } = await sb.from('user_accounts').update(devicePatch(user, ids)).eq('id', user.id)
    .select('id, uid, uuid, username, email, role, device_ids').maybeSingle();
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memperbarui daftar perangkat.');

  const nowIso = new Date().toISOString();
  const lbl = cleanStr(body.label, 32) || undefined;
  if (isUnlink) {
    try { await sb.from('user_devices').delete().eq('user_id', String(user.id)).eq('device_id', deviceId); } catch { /* opsional */ }
    await recordDeviceHistory(sb, user.id, deviceId, { linked_now: false, unlinked_at: nowIso, last_ip: clientIp(req), last_ua: userAgent(req) });
  } else {
    await touchDevice(sb, user.id, deviceId, lbl || null);
    await recordDeviceHistory(sb, user.id, deviceId, { linked_now: true, linked_at: nowIso, unlinked_at: null, label: lbl, last_ip: clientIp(req), last_ua: userAgent(req) });
  }
  await logActivity(sb, req, user.id, isUnlink ? 'device_unlinked' : 'device_linked', { device_id: deviceId });
  await notify(user, isUnlink ? 'device_unlinked' : 'device_linked', { device_id: deviceId, ip: clientIp(req) });

  return { status: 200, body: {
    success: true,
    message: `Device ID ${deviceId} berhasil ${isUnlink ? 'dilepas' : 'ditautkan'} (${ids.length}/${maxDevices} slot terpakai).`,
    device_id: deviceId, device_ids: ids, is_linked: !isUnlink, user_id: isUnlink ? null : user.id,
    max_devices: maxDevices, tier: lim.tier, user: updated, license
  } };
}

async function aChangePasswordOtp(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const oldPw = String(body.old_password || ''), np = String(body.new_password || '');
  if (!V.password(np)) throw new ApiError(400, 'WEAK_PASSWORD', 'Password baru minimal 8 karakter dan mengandung huruf serta angka.');
  await enforceLimit(sb, 'chpw_fail', String(user.id), 5, 900, 'Terlalu banyak salah password lama. Coba lagi dalam 15 menit.');
  const chk = await verifyPassword(oldPw, user.password_hash || user.password);
  if (!chk.ok) { await recordAttempt(sb, 'chpw_fail', String(user.id)); throw new ApiError(400, 'AUTH_INVALID', 'Password lama salah.'); }
  const code = await issueOtp(sb, { purpose: 'change_password', email: user.email.toLowerCase(), userId: user.id });
  await mailReset({ to: user.email, code, username: user.username });
  return { status: 200, body: { success: true, message: 'Kode OTP dikirim ke email Anda.' } };
}

async function aChangePassword(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const code = cleanStr(body.code, 6), np = String(body.new_password || '');
  if (!V.otp(code)) throw new ApiError(400, 'VALIDATION', 'Kode OTP 6 digit wajib diisi.');
  if (!V.password(np)) throw new ApiError(400, 'WEAK_PASSWORD', 'Password baru minimal 8 karakter dan mengandung huruf serta angka.');
  await checkOtp(sb, { purpose: 'change_password', email: user.email.toLowerCase(), code });
  await sb.from('user_accounts').update({ password_hash: hashPasswordCanonical(np) }).eq('id', user.id);
  await revokeSessions(sb, user.id, auth.sid || null);
  await logActivity(sb, req, user.id, 'password_changed');
  await notify(user, 'password_changed', { ip: clientIp(req) });
  return { status: 200, body: { success: true, message: 'Password berhasil diubah. Sesi lain telah dikeluarkan.' } };
}

async function aChangeEmailOtp(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const ne = cleanStr(body.new_email, 254).toLowerCase();
  if (!V.email(ne)) throw new ApiError(400, 'VALIDATION', 'Format email tidak valid.');
  await limitOtp(sb, req, ne);
  const { data: taken } = await sb.from('user_accounts').select('id').eq('email', ne).limit(1);
  if (taken && taken.length) throw new ApiError(409, 'EMAIL_TAKEN', 'Email sudah dipakai akun lain.');
  const code = await issueOtp(sb, { purpose: 'change_email', email: ne, userId: user.id });
  await mailChangeEmail({ to: ne, code, username: user.username });
  return { status: 200, body: { success: true, message: 'Kode OTP dikirim ke email baru.' } };
}

async function aChangeEmail(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const ne = cleanStr(body.new_email, 254).toLowerCase(), code = cleanStr(body.code, 6);
  if (!V.email(ne) || !V.otp(code)) throw new ApiError(400, 'VALIDATION', 'Email baru dan kode 6 digit wajib diisi.');
  const row = await checkOtp(sb, { purpose: 'change_email', email: ne, code });
  if (row.user_id && String(row.user_id) !== String(user.id)) throw new ApiError(400, 'OTP_INVALID', 'Kode salah atau sudah kedaluwarsa.');
  const oldMail = user.email;
  const { error } = await sb.from('user_accounts').update({ email: ne }).eq('id', user.id);
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal mengganti email.');
  await logActivity(sb, req, user.id, 'email_changed', { from: oldMail, to: ne });
  await notify({ ...user, email: oldMail }, 'email_changed', { ip: clientIp(req) });
  return { status: 200, body: { success: true, message: 'Email berhasil diganti.', email: ne } };
}

async function aLogout(req, body, sb, auth) {
  if (auth.sid) await sb.from('auth_sessions').update({ revoked_at: new Date().toISOString() }).eq('id', auth.sid);
  await logActivity(sb, req, auth.sub, 'logout');
  return { status: 200, body: { success: true, message: 'Berhasil keluar.' } };
}

async function aLogoutAll(req, body, sb, auth) {
  await revokeSessions(sb, auth.sub, body.keep_current ? auth.sid || null : null);
  await logActivity(sb, req, auth.sub, 'logout_all');
  return { status: 200, body: { success: true, message: 'Semua sesi dikeluarkan.' } };
}

async function aSessions(req, body, sb, auth) {
  const { data, error } = await sb.from('auth_sessions').select('id,device_id,ip,user_agent,created_at,last_used_at,expires_at')
    .eq('user_id', String(auth.sub)).is('revoked_at', null).gt('expires_at', new Date().toISOString())
    .order('last_used_at', { ascending: false }).limit(20);
  if (error) {
    if (isMissingTable(error)) return { status: 200, body: { success: true, sessions: [] } };
    throw new ApiError(500, 'DB_ERROR', 'Gagal memuat sesi.');
  }
  return { status: 200, body: { success: true, current: auth.sid || null, sessions: data || [] } };
}

async function aActivity(req, body, sb, auth) {
  const { data, error } = await sb.from('auth_activity').select('event,ip,user_agent,meta,created_at')
    .eq('user_id', String(auth.sub)).order('created_at', { ascending: false }).limit(25);
  if (error) {
    if (isMissingTable(error)) return { status: 200, body: { success: true, activity: [] } };
    throw new ApiError(500, 'DB_ERROR', 'Gagal memuat aktivitas.');
  }
  return { status: 200, body: { success: true, activity: data || [] } };
}

async function aRevokeSession(req, body, sb, auth) {
  const sid = cleanStr(body.session_id, 64);
  if (!sid) throw new ApiError(400, 'VALIDATION', 'session_id wajib diisi.');
  const { data: s, error } = await sb.from('auth_sessions').select('id,user_id,device_id,revoked_at')
    .eq('id', sid).eq('user_id', String(auth.sub)).maybeSingle();
  if (error) {
    if (isMissingTable(error)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Tabel sesi belum tersedia.');
    throw new ApiError(500, 'DB_ERROR', 'Gagal memeriksa sesi.');
  }
  if (!s) throw new ApiError(404, 'NOT_FOUND', 'Sesi tidak ditemukan.');
  if (!s.revoked_at) {
    await sb.from('auth_sessions').update({ revoked_at: new Date().toISOString() }).eq('id', sid);
    await logActivity(sb, req, auth.sub, 'session_revoked', { session_id: sid, device_id: s.device_id || null });
  }
  return { status: 200, body: { success: true, message: 'Sesi perangkat dikeluarkan.', session_id: sid, revoked_current: sid === auth.sid } };
}

async function aDeviceHistory(req, body, sb, auth) {
  const user = await getUserById(sb, auth.sub);
  const lim = await OPS.getDeviceLimitInfo(sb, user);
  const linkedIds = normalizeDeviceIds(user.device_ids ?? user.device_id, lim.max_devices);
  const uid = String(user.id);
  const [{ data: uDevs }, { data: sessRows }, { data: actRows }, storedHist] = await Promise.all([
    sb.from('user_devices').select('device_id,label,last_seen,created_at').eq('user_id', uid),
    sb.from('auth_sessions').select('id,device_id,ip,user_agent,created_at,last_used_at,expires_at,revoked_at').eq('user_id', uid).order('last_used_at', { ascending: false }).limit(30),
    sb.from('auth_activity').select('event,ip,user_agent,meta,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
    F.getSetting(sb, 'devhist:' + uid, [])
  ]);
  const devMap = new Map();
  const touchEntry = (id, patch) => {
    const dev = String(id || '').trim().toUpperCase();
    if (!dev) return;
    const prev = devMap.get(dev) || { device_id: dev, label: null, sppg_name: null, linked_now: false, license_status: null, exp_date: null, first_seen: null, last_seen: null, linked_at: null, unlinked_at: null, last_ip: null, last_ua: null };
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== null && v !== ''));
    const next = { ...prev, ...clean };
    if (prev.first_seen && clean.first_seen && prev.first_seen < clean.first_seen) next.first_seen = prev.first_seen;
    if (prev.last_seen && clean.last_seen && prev.last_seen > clean.last_seen) next.last_seen = prev.last_seen;
    devMap.set(dev, next);
  };
  (Array.isArray(storedHist) ? storedHist : []).forEach(x => touchEntry(x.device_id, x));
  (uDevs || []).forEach(d => touchEntry(d.device_id, { label: d.label, first_seen: d.created_at, last_seen: d.last_seen || d.created_at, linked_now: true }));
  linkedIds.forEach(id => touchEntry(id, { linked_now: true }));
  (sessRows || []).forEach(s => { if (s.device_id) touchEntry(s.device_id, { first_seen: s.created_at, last_seen: s.last_used_at || s.created_at, last_ip: s.ip, last_ua: s.user_agent }); });
  const devEvents = ['login', 'logout', 'logout_all', 'login_failed', 'device_linked', 'device_unlinked', 'session_revoked', 'device_transferred'];
  const events = (actRows || []).filter(a => devEvents.includes(a.event)).map(a => {
    const did = a.meta?.device_id ? String(a.meta.device_id).toUpperCase() : null;
    if (did) touchEntry(did, { first_seen: a.created_at, last_seen: a.created_at, last_ip: a.ip, last_ua: a.user_agent, ...(a.event === 'device_linked' ? { linked_at: a.created_at } : {}), ...(a.event === 'device_unlinked' ? { unlinked_at: a.created_at } : {}) });
    return { event: a.event, device_id: did, ip: a.ip || null, parsed_ua: parseUserAgent(a.user_agent), meta: a.meta || {}, created_at: a.created_at };
  });
  const allDevIds = [...devMap.keys()];
  if (allDevIds.length) {
    const { data: lics } = await sb.from('licenses').select('device_id,status,exp_date,sppg_name').in('device_id', allDevIds);
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    (lics || []).forEach(l => {
      let st = l.status || 'inactive';
      if (st === 'active' && l.exp_date && String(l.exp_date).slice(0, 10) < today) st = 'expired';
      touchEntry(l.device_id, { sppg_name: l.sppg_name || null, license_status: st, exp_date: l.exp_date || null });
    });
  }
  const devices = [...devMap.values()].map(d => ({ ...d, linked_now: linkedIds.includes(d.device_id), parsed_ua: d.last_ua ? parseUserAgent(d.last_ua) : null }))
    .sort((a, b) => Number(b.linked_now) - Number(a.linked_now) || String(b.last_seen || '').localeCompare(String(a.last_seen || '')));
  const nowMs = Date.now();
  const sessions = (sessRows || []).map(s => ({
    id: s.id, is_current: s.id === auth.sid,
    state: s.revoked_at ? 'revoked' : (new Date(s.expires_at).getTime() < nowMs ? 'expired' : 'active'),
    device_id: s.device_id || null, ip: s.ip || null, user_agent: s.user_agent || '',
    parsed_ua: parseUserAgent(s.user_agent), created_at: s.created_at, last_used_at: s.last_used_at || s.created_at,
    expires_at: s.expires_at, revoked_at: s.revoked_at || null
  }));
  return { status: 200, body: { success: true, devices, sessions, events, max_devices: lim.max_devices, tier: lim.tier } };
}


// ---------- AVATAR & RELEASE (menggantikan akses anon langsung dari browser) ----------
async function aUpdateAvatar(req, body, sb, auth) {
  const img = String(body.avatar || body.avatar_url || '');
  if (img === '') {
    const { error: e0 } = await sb.from('user_accounts').update({ avatar_url: null }).eq('id', auth.sub);
    if (e0) throw new ApiError(500, 'DB_ERROR', 'Gagal menghapus avatar: ' + String(e0.message || '').slice(0, 120));
    return { status: 200, body: { success: true, message: 'Avatar dihapus.' } };
  }
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(img)) throw new ApiError(400, 'VALIDATION', 'Format gambar tidak valid.');
  if (img.length > 400 * 1024) throw new ApiError(413, 'TOO_LARGE', 'Ukuran gambar terlalu besar (maks ~300 KB).');
  const { error } = await sb.from('user_accounts').update({ avatar_url: img }).eq('id', auth.sub);
  if (error) throw new ApiError(500, 'DB_ERROR', /avatar_url/.test(String(error.message || '')) ? 'Kolom avatar_url belum ada di database. Jalankan migrasi 20261215_ops.sql.' : 'Gagal menyimpan avatar: ' + String(error.message || '').slice(0, 120));
  return { status: 200, body: { success: true, message: 'Avatar tersimpan.' } };
}

async function requireRole(sb, auth, roles) {
  const user = await getUserById(sb, auth.sub);
  if (!roles.includes(roleOf(user))) throw new ApiError(403, 'FORBIDDEN', 'Akses ditolak untuk peran akun ini.');
  return user;
}

async function aReleaseGet(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer', 'admin']);
  const { data, error } = await sb.from('releases').select('id,version,download_url,changelog,updated_at').order('id', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat data rilis.');
  return { status: 200, body: { success: true, release: data || null } };
}

async function aReleaseSave(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const version = cleanStr(body.version, 40), download_url = cleanStr(body.download_url, 500), changelog = cleanStr(body.changelog, 8000);
  if (!version || !/^https?:\/\//i.test(download_url)) throw new ApiError(400, 'VALIDATION', 'Versi dan URL unduhan (http/https) wajib diisi.');
  const now = new Date().toISOString();
  const { data: ex } = await sb.from('releases').select('id').order('id', { ascending: false }).limit(1).maybeSingle();
  let id = ex?.id, err;
  if (id) ({ error: err } = await sb.from('releases').update({ version, download_url, changelog, updated_at: now }).eq('id', id));
  else { const r = await sb.from('releases').insert({ version, download_url, changelog, created_at: now, updated_at: now }).select('id').single(); err = r.error; id = r.data?.id; }
  if (err) throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan rilis.');
  await logActivity(sb, req, user.id, 'release_published', { version });
  await F.auditLog(sb, req, user, 'release_published', version, { download_url });
  return { status: 200, body: { success: true, message: 'Rilis dipublikasikan.', id } };
}

// ============================================================
// ROUTER
// ============================================================
const PUBLIC_ACTIONS = {
  ...FORUM.PUBLIC,
  client_check: INT.clientCheck, login: aLogin, refresh: aRefresh, register: aRegister, verify_email: aVerifyEmail,
  resend_verification: aResendVerification, forgot_password: aForgotPassword, reset_password: aResetPassword,
  qris_create: async (r, b, sb) => ({ status: 200, body: (await F.qrisCreate(r, b, sb)).body }),
  qris_status: F.qrisStatus,
  payment_config: F.paymentConfig, app_notice: OPS.appNotice, client_error: OPS.clientError, promo_check: OPS.promoCheck
};
const AUTH_ACTIONS = {
  ...FORUM.AUTH,
  ...FDM.AUTH,
  ...FX.AUTH,
  me: aMe, logout: aLogout, logout_all: aLogoutAll, sessions: aSessions, activity: aActivity, device_history: aDeviceHistory, revoke_session: aRevokeSession,
  change_password_otp: aChangePasswordOtp, change_password: aChangePassword,
  change_email_otp: aChangeEmailOtp, change_email: aChangeEmail,
  link_device: aDeviceBinding, unlink_device: aDeviceBinding, list_devices: aListDevices, device_label: aDeviceLabel,
  update_avatar: aUpdateAvatar, release_get: aReleaseGet, release_save: aReleaseSave,
  trial_start: F.trialStart, trial_status: F.trialStatus, my_transactions: F.myTransactions, portion_history: F.portionHistory,
  admin_transfer_device: F.adminTransferDevice,
  admin_policy_get: INT.policyGet, dev_policy_set: INT.policySet, admin_integrity_list: INT.integrityList, dev_release_register: INT.releaseRegister, dev_release_status: INT.releaseStatus, admin_hold_set: INT.holdSet,
  link_create: SL.linkCreate, link_list: SL.linkList, link_update: SL.linkUpdate, link_delete: SL.linkDelete, link_stats: SL.linkStats,
  calendar_month: PRO.calendarMonth, templates_list: PRO.templatesList, template_save: PRO.templateSave, template_delete: PRO.templateDelete,
  telegram_get: PRO.telegramGet, telegram_link: PRO.telegramLink, telegram_unlink: PRO.telegramUnlink,
  admin_view_as: PRO.adminViewAs, admin_ai_quality: PRO.adminAiQuality,
  ai_memory_get: F.aiMemoryGet, ai_memory_set: F.aiMemorySet, ai_feedback: F.aiFeedback, ai_stats: F.aiStats, autopilot_latest: F.autopilotLatest, ai_usage_stats: F.aiUsageStats, ai_log: F.aiLog,
  notifications: F.notifications, announcement_dismiss: F.announcementDismiss, referral_info: F.referralInfo, referral_redeem: F.referralRedeem, referral_claim: F.referralClaim,
  backup_versions: F.backupVersions, backup_version_get: F.backupVersionGet, backup_restore: F.backupRestore, backup_version_label: F.backupVersionLabel, backup_version_delete: F.backupVersionDelete,
  dev_payment_get: OPS.devPaymentGet, dev_qris_save: OPS.devQrisSave, dev_qris_delete: OPS.devQrisDelete, dev_payment_select: OPS.devPaymentSelect,
  admin_flags_get: OPS.adminFlagsGet, admin_flag_set: OPS.adminFlagSet, admin_maintenance_set: OPS.adminMaintenanceSet, admin_rollout_set: OPS.adminRolloutSet,
  admin_referral_set: OPS.adminReferralSet, admin_referral_diag: OPS.adminReferralDiag, admin_segments: OPS.adminSegments, admin_broadcast: OPS.adminBroadcast,
  admin_user_search: OPS.adminUserSearch, dev_set_role: OPS.devSetRole, dev_staff_list: OPS.devStaffList, admin_promo_list: OPS.adminPromoList, admin_promo_save: OPS.adminPromoSave, admin_promo_delete: OPS.adminPromoDelete,
  admin_health: OPS.adminHealth, admin_error_groups: OPS.adminErrorGroups, admin_perms_list: OPS.adminPermsList, admin_perms_set: OPS.adminPermsSet,
  admin_reconcile: OPS.adminReconcile, admin_churn: OPS.adminChurn,
  admin_device_limits_get: OPS.adminDeviceLimitsGet, admin_device_limit_set: OPS.adminDeviceLimitSet, admin_default_device_limit_set: OPS.adminDefaultDeviceLimitSet,
  prefs_get: OPS.prefsGet, prefs_set: OPS.prefsSet, export_my_data: OPS.exportMyData,
  my_badges: BDG.myBadges, badge_catalog: BDG.badgeCatalog, badge_def_save: BDG.badgeDefSave, badge_def_delete: BDG.badgeDefDelete, badge_user_get: BDG.badgeUserGet, user_verify_set: BDG.userVerifySet, badge_grant: BDG.badgeGrant, badge_revoke: BDG.badgeRevoke,
  referral_leaderboard: OPS.referralLeaderboard, weekly_summary: OPS.weeklySummary, release_info: OPS.releaseInfo,
  ticket_assign: SUP.ticketAssign, ticket_merge: SUP.ticketMerge, canned_list: SUP.cannedList, canned_save: SUP.cannedSave, canned_delete: SUP.cannedDelete,
  support_status: SUP.supportStatus, ticket_create: SUP.ticketCreate, ticket_list: SUP.ticketList, ticket_get: SUP.ticketGet, ticket_reply: SUP.ticketReply, ticket_set_status: SUP.ticketSetStatus, admin_ticket_list: SUP.adminTicketList, admin_support_ping: SUP.adminSupportPing,
  admin_dashboard: F.adminDashboard, admin_audit: F.adminAudit, admin_qris_list: F.adminQrisList, admin_qris_confirm: F.adminQrisConfirm
};
const REMOVED = ['send_verification_email', 'send_reset_password_email'];

async function health(res, deep) {
  const out = { success: true, version: API_VERSION, time: new Date().toISOString(), checks: {} };
  try { getJwtSecret(); out.checks.jwt = 'ok'; } catch { out.checks.jwt = 'missing'; }
  out.checks.smtp_config = (process.env.EMAIL_ID || process.env.SMTP_USER) && (process.env.EMAIL_PASS || process.env.SMTP_PASS) ? 'ok' : 'missing';
  try {
    const sb = getSupabaseAdmin();
    const t0 = Date.now();
    const { error } = await sb.from('user_accounts').select('id', { count: 'exact', head: true }).limit(1);
    out.checks.database = error ? 'error' : 'ok';
    out.checks.database_ms = Date.now() - t0;
    if (deep) {
      for (const t of ['auth_attempts', 'auth_otps', 'auth_sessions', 'auth_activity', 'user_devices']) {
        const r = await sb.from(t).select('*', { count: 'exact', head: true }).limit(1);
        out.checks['table_' + t] = r.error ? 'missing' : 'ok';
      }
    }
  } catch { out.checks.database = 'unconfigured'; }
  out.success = Object.values(out.checks).every(v => typeof v !== 'string' || ['ok'].includes(v) || v.endsWith('ms'));
  return sendJson(res, out.success ? 200 : 503, out);
}

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method === 'GET') {
    if (req.query?.health) return health(res, req.query.health === 'deep');
    const anon = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6ZnFjdXl4b3dobXlnaHB5bHZxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU3MTA4NzksImV4cCI6MjA5MTI4Njg3OX0.8V7n_y5_J_J4z_e_J2A569959p_13y1X2_58711334c';
    const url = getSupabaseUrl();
    return sendJson(res, 200, { success: true, version: API_VERSION, supabaseUrl: url, supabaseAnonKey: anon, SUPABASE_URL: url, SUPABASE_ANON_KEY: anon });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return sendError(res, new ApiError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed.'));
  }

  try {
    let body;
    try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); }
    catch { throw new ApiError(400, 'BAD_JSON', 'Body request bukan JSON yang valid.'); }
    const action = String(body.action || '').trim().toLowerCase();

    if (REMOVED.includes(action)) {
      throw new ApiError(410, 'ACTION_REMOVED', 'Action ini sudah dihapus demi keamanan. Gunakan "register", "forgot_password", atau "resend_verification".');
    }
    const sb = getSupabaseAdmin();
    let result;
    if (PUBLIC_ACTIONS[action]) {
      result = await PUBLIC_ACTIONS[action](req, body, sb);
    } else if (AUTH_ACTIONS[action]) {
      body.action = action;
      const auth = await authenticate(req, body, sb);
      result = await AUTH_ACTIONS[action](req, body, sb, auth);
    } else {
      throw new ApiError(400, 'UNKNOWN_ACTION', `Action API tidak dikenal. Gunakan: ${[...Object.keys(PUBLIC_ACTIONS), ...Object.keys(AUTH_ACTIONS)].join(', ')}.`);
    }
    return sendJson(res, result.status, result.body);
  } catch (err) {
    if (err instanceof ApiError) return sendError(res, err);
    console.error('API ERROR:', { message: err.message, code: err.code, stack: err.stack });
    return sendError(res, new ApiError(500, 'SERVER_ERROR', 'Terjadi kesalahan pada server.'));
  }
}
