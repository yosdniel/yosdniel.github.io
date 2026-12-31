/**
 * Operasional & pengaturan: pilihan QRIS developer, flag, notice/pemeliharaan, segmen & pengumuman,
 * pencarian pengguna, promo, kesehatan sistem, log galat klien, izin admin, ekspor data, leaderboard referral.
 * Migrasi: supabase/migrations/20261215_ops.sql
 */
import crypto from 'node:crypto';
import { ApiError, MAX_DEVICES_PER_ACCOUNT, cleanStr, clientIp, normalizeDeviceIds, authenticate, enforceLimit, recordAttempt } from './core.js';
import { requireRole, auditLog, getSetting, setSetting, needPerm, flagOn, qrisEntries, paymentActive, qrisStaticToDynamic, ADMIN_PERMS, refCfg } from './features.js';
import { sendMail } from './mail.js';

const roleOf = u => String(u?.role || 'user').toLowerCase();
const todayWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const addDays = (ymd, n) => { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const normDev = v => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
const miss = e => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));
const ok = body => ({ status: 200, body: { success: true, ...body } });
const isDev = u => roleOf(u) === 'developer';
const mask = t => { t = String(t || ''); return t.length <= 24 ? t.replace(/./g, '•') : t.slice(0, 10) + '…' + t.slice(-6); };
const staff = ['admin', 'developer'];

/* ===================== PEMBAYARAN (pilihan developer) ===================== */
export async function devPaymentGet(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  const entries = await qrisEntries(sb), active = await paymentActive(sb);
  const tokopay = true;
  return ok({ active: active || '', legacy_mode: !active, options: [{ id: 'tokopay', label: 'QRIS Tokopay (otomatis, realtime)', type: 'tokopay', available: tokopay },
    ...entries.map(e => ({ id: e.id, label: e.label || 'QRIS', type: 'static', env: !!e.env, preview: mask(e.payload), available: true }))] });
}
export async function devQrisSave(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const label = cleanStr(body.label, 60), payload = String(body.payload || '').trim();
  if (label.length < 2) throw new ApiError(400, 'VALIDATION', 'Beri nama untuk QRIS ini (mis. "QRIS BCA Toko").');
  try { qrisStaticToDynamic(payload, 10000); } catch (e) { throw new ApiError(400, 'QRIS_INVALID', 'Teks QRIS tidak valid: ' + e.message); }
  const list = (await getSetting(sb, 'qris_list', [])).filter(x => x && x.id);
  const id = cleanStr(body.id, 20);
  const i = id ? list.findIndex(x => x.id === id) : -1;
  if (i >= 0) { list[i] = { ...list[i], label, payload }; }
  else { if (list.length >= 10) throw new ApiError(400, 'LIMIT', 'Maksimal 10 QRIS tersimpan.'); list.push({ id: 'q' + crypto.randomBytes(4).toString('hex'), label, payload, created_at: new Date().toISOString() }); }
  await setSetting(sb, 'qris_list', list, user.username);
  await auditLog(sb, req, user, 'qris_saved', label, {});
  return ok({ message: 'QRIS disimpan.' });
}
export async function devQrisDelete(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const id = cleanStr(body.id, 20), active = await paymentActive(sb);
  if (id === active) throw new ApiError(409, 'IN_USE', 'QRIS ini sedang dipakai. Pilih metode lain dahulu.');
  const list = (await getSetting(sb, 'qris_list', [])).filter(x => x && x.id !== id);
  await setSetting(sb, 'qris_list', list, user.username);
  await auditLog(sb, req, user, 'qris_deleted', id, {});
  return ok({ message: 'QRIS dihapus.' });
}
export async function devPaymentSelect(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const active = cleanStr(body.active, 20), entries = await qrisEntries(sb);
  if (active !== 'tokopay' && !entries.some(x => x.id === active)) throw new ApiError(400, 'VALIDATION', 'Metode tidak ditemukan.');
  await setSetting(sb, 'payment', { active }, user.username);
  await auditLog(sb, req, user, 'payment_method_selected', active, {});
  return ok({ message: 'Metode pembayaran aktif diperbarui.', active });
}

/* ===================== NOTICE publik: pemeliharaan + flag ===================== */
/* Status pemeliharaan: aktif bila on && sekarang di dalam [from, to]. block = blokir penuh (modal userscript + 503 login/AI) kecuali admin/developer. */
export function maintenanceView(m, now = Date.now()) {
  if (!m || !m.on || !m.text) return null;
  const from = m.from ? new Date(m.from).getTime() : 0, to = m.to ? new Date(m.to).getTime() : Infinity;
  if (now > to) return null;
  const active = now >= from;
  return { title: String(m.title || 'Sedang Pemeliharaan').slice(0, 80), text: String(m.text).slice(0, 300), from: m.from || null, to: m.to || null, active, block: !!m.block && active, portal: m.portal !== false };
}
export async function assertNotMaintenance(sb, role, client) {
  const v = maintenanceView(await getSetting(sb, 'maintenance', null));
  if (v && v.block && (v.portal || client === 'userscript') && !staff.includes(String(role || 'user').toLowerCase())) {
    throw new ApiError(503, 'MAINTENANCE', v.text, { maintenance: v });
  }
}
export async function appNotice(req, body, sb) {
  const maintenance = maintenanceView(await getSetting(sb, 'maintenance', null));
  let exempt = false;
  if (maintenance && maintenance.block) {
    try { const a = await authenticate(req, body, sb); const { data: u } = await sb.from('user_accounts').select('role').eq('id', a.sub).maybeSingle(); exempt = staff.includes(String((u && u.role) || a.role || '').toLowerCase()); } catch { /* tanpa token = pengguna biasa */ }
  }
  const defs = await getSetting(sb, 'flags', {}), seed = normDev(body.device_id) || clientIp(req);
  const flags = {};
  for (const k of Object.keys(defs)) flags[k] = await flagOn(sb, k, seed + k);
  return ok({ maintenance, exempt, flags, server_now: Date.now() });
}
export async function adminFlagsGet(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  return ok({ flags: await getSetting(sb, 'flags', {}), maintenance: await getSetting(sb, 'maintenance', {}), rollout: await getSetting(sb, 'rollout', { percent: 100 }), referral: await refCfg(sb) });
}
export async function adminFlagSet(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const name = cleanStr(body.name, 30).toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (!name) throw new ApiError(400, 'VALIDATION', 'Nama flag tidak valid.');
  const flags = await getSetting(sb, 'flags', {});
  if (body.remove) delete flags[name];
  else flags[name] = { on: body.on !== false, percent: Math.min(100, Math.max(0, Number(body.percent ?? 100))) };
  await setSetting(sb, 'flags', flags, user.username);
  await auditLog(sb, req, user, 'flag_set', name, flags[name] || { removed: true });
  return ok({ flags });
}
export async function adminMaintenanceSet(req, body, sb, auth) {
  const user = await requireRole(sb, auth, staff); await needPerm(sb, user, 'broadcast');
  const v = { on: !!body.on, block: !!body.block, portal: body.portal !== false, title: cleanStr(body.title, 80), text: cleanStr(body.text, 300), from: body.from ? new Date(body.from).toISOString() : null, to: body.to ? new Date(body.to).toISOString() : null };
  if (v.on && !v.text) throw new ApiError(400, 'VALIDATION', 'Isi teks banner.');
  await setSetting(sb, 'maintenance', v, user.username);
  await auditLog(sb, req, user, 'maintenance_set', v.on ? 'on' : 'off', v);
  return ok({ maintenance: v });
}
export async function adminRolloutSet(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const percent = Math.min(100, Math.max(0, Math.round(Number(body.percent))));
  if (!Number.isFinite(percent)) throw new ApiError(400, 'VALIDATION', 'Persen tidak valid.');
  await setSetting(sb, 'rollout', { percent }, user.username);
  await auditLog(sb, req, user, 'rollout_set', String(percent), {});
  return ok({ rollout: { percent } });
}
export async function adminReferralSet(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['developer']);
  const v = { enabled: body.enabled !== false, days: Number(body.days), max_uses: Number(body.max_uses), new_days: Number(body.new_days), require_unpaid: body.require_unpaid !== false };
  await setSetting(sb, 'referral', v, user.username);
  await auditLog(sb, req, user, 'referral_cfg', '', v);
  return ok({ referral: await refCfg(sb) });
}
export async function adminReferralDiag(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const out = [];
  for (const t of ['referrals', 'referral_uses', 'app_settings']) {
    const { error } = await sb.from(t).select('*', { head: true, count: 'exact' }).limit(1);
    out.push({ tabel: t, ok: !error, detail: error ? (miss(error) ? 'belum ada — jalankan migrasi' : error.message) : 'siap' });
  }
  const { count } = await sb.from('referral_uses').select('id', { count: 'exact', head: true });
  return ok({ checks: out, cfg: await refCfg(sb), total_uses: count || 0 });
}

/* ===================== SEGMEN & PENGUMUMAN ===================== */
const SEGMENTS = ['semua', 'aktif', 'hampir_habis', 'kedaluwarsa', 'trial', 'berbayar', 'baru', 'tidur'];
async function loadBase(sb) {
  const [lic, usr, tri, trx] = await Promise.all([
    sb.from('licenses').select('device_id,user_id,status,exp_date').limit(5000),
    sb.from('user_accounts').select('id,username,email,role,created_at').limit(5000),
    sb.from('trials').select('device_id').limit(5000),
    sb.from('transactions').select('device_id').limit(5000)]);
  return { lic: lic.data || [], usr: usr.data || [], tri: tri.data || [], trx: trx.data || [] };
}
function memberOf(base, u, today) {
  const mine = base.lic.filter(l => String(l.user_id) === String(u.id));
  const devs = new Set(mine.map(l => normDev(l.device_id)));
  const act = mine.some(l => String(l.status).toLowerCase() === 'active' && (l.exp_date || '') >= today);
  const soon = mine.some(l => (l.exp_date || '') >= today && l.exp_date <= addDays(today, 7) && !String(l.exp_date).startsWith('2099'));
  const expired = mine.length > 0 && !act;
  const paid = base.trx.some(t => devs.has(normDev(t.device_id)));
  const trial = base.tri.some(t => devs.has(normDev(t.device_id))) && !paid;
  const baru = u.created_at && Date.now() - new Date(u.created_at).getTime() < 14 * 864e5;
  const tidur = !act && u.created_at && Date.now() - new Date(u.created_at).getTime() > 30 * 864e5;
  const s = new Set(['semua']);
  if (act) s.add('aktif'); if (soon) s.add('hampir_habis'); if (expired) s.add('kedaluwarsa');
  if (trial) s.add('trial'); if (paid) s.add('berbayar'); if (baru) s.add('baru'); if (tidur) s.add('tidur');
  return s;
}
export async function userSegments(sb, user) { const base = await loadBase(sb); return memberOf(base, user, todayWIB()); }
async function segmentList(sb, seg) {
  const base = await loadBase(sb), today = todayWIB();
  return base.usr.filter(u => roleOf(u) === 'user' && memberOf(base, u, today).has(seg));
}
export async function adminSegments(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const base = await loadBase(sb), today = todayWIB(), counts = Object.fromEntries(SEGMENTS.map(s => [s, 0]));
  base.usr.filter(u => roleOf(u) === 'user').forEach(u => memberOf(base, u, today).forEach(s => counts[s]++));
  return ok({ segments: counts });
}
export async function announcementsFor(sb, user) {
  const list = await getSetting(sb, 'announcements', []);
  const now = Date.now(), live = (Array.isArray(list) ? list : []).filter(a => a && (!a.expires || new Date(a.expires).getTime() > now));
  if (!live.length) return [];
  const segs = live.some(a => a.segment && a.segment !== 'semua') ? await userSegments(sb, user) : new Set(['semua']);
  return live.filter(a => !a.segment || segs.has(a.segment));
}
export async function adminBroadcast(req, body, sb, auth) {
  const user = await requireRole(sb, auth, staff); await needPerm(sb, user, 'broadcast');
  const title = cleanStr(body.title, 80), text = cleanStr(body.body, 600), seg = SEGMENTS.includes(body.segment) ? body.segment : 'semua';
  const targets = await segmentList(sb, seg);
  if (body.preview) return ok({ recipients: targets.length, segment: seg });
  if (title.length < 3 || text.length < 5) throw new ApiError(400, 'VALIDATION', 'Judul dan isi pengumuman wajib diisi.');
  const days = Math.min(30, Math.max(1, Number(body.days) || 7));
  const list = (await getSetting(sb, 'announcements', [])).filter(a => a && (!a.expires || new Date(a.expires) > new Date())).slice(-19);
  const a = { id: 'a' + crypto.randomBytes(3).toString('hex'), title, body: text, segment: seg, at: new Date().toISOString(), expires: new Date(Date.now() + days * 864e5).toISOString(), by: user.username };
  list.push(a); await setSetting(sb, 'announcements', list, user.username);
  let sent = 0;
  if (body.email) {
    for (const u of targets.slice(0, 200)) {
      if (!u.email) continue;
      const pref = await getSetting(sb, 'prefs:' + u.id, {});
      if (pref.email === false || (pref.types && pref.types.announce === false)) continue;
      try { await sendMail({ to: u.email, subject: title, text: text + '\n\nMindspace Studio' }); sent++; } catch { /* lanjut */ }
    }
  }
  await auditLog(sb, req, user, 'broadcast', seg, { title, recipients: targets.length, emails: sent });
  return ok({ announcement: a, recipients: targets.length, emails_sent: sent });
}

/* ===================== PENCARIAN PENGGUNA ===================== */
export async function adminUserSearch(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'users');
  const q = cleanStr(body.q, 60).replace(/[%,()]/g, '').trim();
  if (q.length < 2) throw new ApiError(400, 'VALIDATION', 'Ketik minimal 2 karakter.');
  const found = new Map();
  const add = r => (r || []).forEach(u => found.set(u.id, u));
  add((await sb.from('user_accounts').select('id,username,email,role,created_at').or(`username.ilike.%${q}%,email.ilike.%${q}%`).limit(10)).data);
  const dev = normDev(q);
  if (dev.length >= 3) {
    const { data: lic } = await sb.from('licenses').select('user_id').ilike('device_id', `%${dev}%`).limit(10);
    const ids = [...new Set((lic || []).map(l => l.user_id).filter(Boolean))];
    if (ids.length) add((await sb.from('user_accounts').select('id,username,email,role,created_at').in('id', ids)).data);
  }
  if (/^TKT-/i.test(q)) {
    const { data: t } = await sb.from('support_tickets').select('user_id').eq('code', q.toUpperCase()).maybeSingle();
    if (t) add((await sb.from('user_accounts').select('id,username,email,role,created_at').eq('id', t.user_id)).data);
  }
  const users = [...found.values()].slice(0, 10), out = [];
  for (const u of users) {
    const [{ data: lic }, { data: tk }] = await Promise.all([
      sb.from('licenses').select('device_id,status,exp_date,sppg_name').eq('user_id', u.id).limit(20),
      sb.from('support_tickets').select('code,subject,status,updated_at').eq('user_id', String(u.id)).order('updated_at', { ascending: false }).limit(5)]);
    const devs = (lic || []).map(l => normDev(l.device_id));
    let trx = [];
    if (devs.length) trx = (await sb.from('transactions').select('device_id,amount,paket_hari,created_at').in('device_id', devs).order('created_at', { ascending: false }).limit(5)).data || [];
    const lim = await getDeviceLimitInfo(sb, u);
    out.push({ user: { id: u.id, username: u.username, email: u.email, role: u.role, created_at: u.created_at, max_devices: lim.max_devices, device_tier: lim.tier, device_limit_note: lim.note, device_limit_custom: lim.custom }, licenses: lic || [], tickets: tk || [], transactions: trx });
  }
  return ok({ results: out });
}

/* ===================== PROMO ===================== */
export async function adminPromoList(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'payments');
  const { data, error } = await sb.from('promo_codes').select('*').order('created_at', { ascending: false }).limit(100);
  if (error && !miss(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat promo.');
  return ok({ promos: data || [] });
}
export async function adminPromoSave(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'payments');
  const code = cleanStr(body.code, 30).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3) throw new ApiError(400, 'VALIDATION', 'Kode minimal 3 karakter (huruf/angka).');
  const kind = body.kind === 'amount' ? 'amount' : 'percent', value = Math.round(Number(body.value));
  if (!(value > 0) || (kind === 'percent' && value > 90)) throw new ApiError(400, 'VALIDATION', kind === 'percent' ? 'Persen 1-90.' : 'Nominal harus > 0.');
  const row = { code, kind, value, max_uses: Math.max(0, Math.round(Number(body.max_uses) || 0)), expires_at: body.expires_at ? new Date(body.expires_at).toISOString() : null, active: body.active !== false, note: cleanStr(body.note, 120), created_by: me.username };
  const { error } = await sb.from('promo_codes').upsert(row, { onConflict: 'code' });
  if (error) { if (miss(error)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261215_ops.sql.'); throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan promo.'); }
  await auditLog(sb, req, me, 'promo_saved', code, { kind, value });
  return ok({ message: 'Promo disimpan.' });
}
export async function adminPromoDelete(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'payments');
  const code = cleanStr(body.code, 30).toUpperCase();
  await sb.from('promo_codes').delete().eq('code', code);
  await auditLog(sb, req, me, 'promo_deleted', code, {});
  return ok({ message: 'Promo dihapus.' });
}
export async function promoCheck(req, body, sb) {
  const code = cleanStr(body.code, 30).toUpperCase(), { promoCalc } = await import('./features.js');
  if (!code) throw new ApiError(400, 'VALIDATION', 'Isi kode promo.');
  // Mencegah penebakan kode promo: maksimal 20 percobaan per IP setiap 10 menit.
  const ip = clientIp(req) || 'unknown';
  await enforceLimit(sb, 'promo_check', ip, 20, 600, 'Terlalu banyak cek kode promo. Coba lagi beberapa menit lagi.');
  await recordAttempt(sb, 'promo_check', ip);
  const { data } = await sb.from('promo_codes').select('*').eq('code', code).maybeSingle();
  if (!data) return ok({ valid: false, message: 'Kode promo tidak ditemukan.' });
  const c = promoCalc(data, 100000);
  return ok({ valid: c.ok, kind: data.kind, value: data.value, message: c.ok ? (data.kind === 'percent' ? `Diskon ${data.value}%` : `Potongan Rp ${Number(data.value).toLocaleString('id-ID')}`) : c.msg });
}

/* ===================== KESEHATAN SISTEM & LOG GALAT ===================== */
export async function adminHealth(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const t0 = Date.now(); let db = true, dbMs = 0;
  { const { error } = await sb.from('user_accounts').select('id', { head: true, count: 'exact' }).limit(1); dbMs = Date.now() - t0; db = !error; }
  const tables = {};
  for (const t of ['auth_sessions', 'support_tickets', 'referrals', 'referral_uses', 'ai_usage', 'autopilot_reports', 'app_settings', 'promo_codes', 'client_errors', 'qris_payments', 'transactions']) {
    const { error } = await sb.from(t).select('*', { head: true, count: 'exact' }).limit(1); tables[t] = !error;
  }
  const env = { JWT_SECRET: !!process.env.JWT_SECRET, SUPABASE_SERVICE_ROLE_KEY: !!(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY), GEMINI_API_KEY: !!process.env.GEMINI_API_KEY, EMAIL: !!((process.env.EMAIL_ID || process.env.SMTP_USER) && (process.env.EMAIL_PASS || process.env.SMTP_PASS)), CRON_SECRET: !!process.env.CRON_SECRET, QRIS_STATIC: !!process.env.QRIS_STATIC };
  const problems = [];
  if (!db) problems.push('Database tidak dapat diakses');
  Object.entries(tables).filter(([, v]) => !v).forEach(([k]) => problems.push(`Tabel ${k} belum ada / tidak terbaca`));
  ['JWT_SECRET', 'SUPABASE_SERVICE_ROLE_KEY', 'GEMINI_API_KEY', 'EMAIL', 'CRON_SECRET'].filter(k => !env[k]).forEach(k => problems.push(`Env ${k} belum diisi`));
  const entry = { at: new Date().toISOString(), db, db_ms: dbMs, problems: problems.length };
  if (body.save !== false) { const h = await getSetting(sb, 'health_history', []); h.push(entry); try { await setSetting(sb, 'health_history', h.slice(-40), 'system'); } catch { /* abaikan */ } }
  return ok({ db, db_ms: dbMs, tables, env, problems, history: (await getSetting(sb, 'health_history', [])).slice(-20) });
}
const _errRate = new Map();
export async function clientError(req, body, sb) {
  const ip = clientIp(req), now = Date.now(), r = (_errRate.get(ip) || []).filter(t => now - t < 60000);
  if (r.length >= 10) return ok({ skipped: true });
  r.push(now); _errRate.set(ip, r);
  if (_errRate.size > 2000) _errRate.clear();
  const row = { version: cleanStr(body.version, 20), kind: cleanStr(body.kind, 30) || 'js', message: cleanStr(body.message, 300), page: cleanStr(body.page, 80), device_id: normDev(body.device_id).slice(0, 40) || null };
  if (!row.message) return ok({ skipped: true });
  const { error } = await sb.from('client_errors').insert(row);
  if (error && !miss(error)) console.warn('client_errors:', error.message);
  return ok({});
}
export async function adminErrorGroups(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data, error } = await sb.from('client_errors').select('version,kind,message,page,created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(1000);
  if (error && !miss(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat log galat.');
  const g = new Map();
  (data || []).forEach(e => { const k = `${e.version}|${e.message}`; const x = g.get(k) || { version: e.version, kind: e.kind, message: e.message, page: e.page, count: 0, last: e.created_at }; x.count++; g.set(k, x); });
  return ok({ groups: [...g.values()].sort((a, b) => b.count - a.count).slice(0, 60), total: (data || []).length });
}

/* ===================== IZIN ADMIN ===================== */
export async function adminPermsList(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  const { data } = await sb.from('user_accounts').select('id,username,role').eq('role', 'admin').limit(100);
  const out = [];
  for (const a of data || []) { const c = await getSetting(sb, 'perm:' + a.id, null); out.push({ id: a.id, username: a.username, allow: c && Array.isArray(c.allow) ? c.allow : ADMIN_PERMS }); }
  return ok({ admins: out, all: ADMIN_PERMS });
}
export async function adminPermsSet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const id = cleanStr(body.user_id, 60), allow = (Array.isArray(body.allow) ? body.allow : []).filter(x => ADMIN_PERMS.includes(x));
  const { data: u } = await sb.from('user_accounts').select('id,role,username').eq('id', id).maybeSingle();
  if (!u || roleOf(u) !== 'admin') throw new ApiError(404, 'NOT_FOUND', 'Admin tidak ditemukan.');
  await setSetting(sb, 'perm:' + id, { allow }, me.username);
  await auditLog(sb, req, me, 'perms_set', u.username, { allow });
  return ok({ allow });
}

/* ===================== PENGGUNA: prefs, ekspor, leaderboard, ringkasan ===================== */
export async function prefsGet(req, body, sb, auth) {
  await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const p = await getSetting(sb, 'prefs:' + auth.sub, {});
  return ok({ prefs: { weekly: p.weekly === true, email: p.email !== false, bell: p.bell !== false, types: { ticket: p.types?.ticket !== false, announce: p.types?.announce !== false, license: p.types?.license !== false } } });
}
export async function prefsSet(req, body, sb, auth) {
  const u = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const t = body.types || {};
  const v = { weekly: body.weekly === true, email: body.email !== false, bell: body.bell !== false, types: { ticket: t.ticket !== false, announce: t.announce !== false, license: t.license !== false } };
  await setSetting(sb, 'prefs:' + u.id, v, u.username);
  return ok({ prefs: v });
}
export async function exportMyData(req, body, sb, auth) {
  const u = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const { data: lic } = await sb.from('licenses').select('device_id,status,exp_date,sppg_name,created_at').eq('user_id', u.id).limit(50);
  const devs = (lic || []).map(l => normDev(l.device_id));
  const [tk, trx, ref, bk] = await Promise.all([
    sb.from('support_tickets').select('code,subject,category,status,created_at').eq('user_id', String(u.id)).limit(200),
    devs.length ? sb.from('transactions').select('device_id,amount,paket_hari,created_at').in('device_id', devs).limit(200) : { data: [] },
    sb.from('referral_uses').select('code,created_at').or(`referrer_id.eq.${u.id},referee_id.eq.${u.id}`).limit(100),
    devs.length ? sb.from('backups').select('device_id,updated_at').in('device_id', devs) : { data: [] }]);
  return ok({ exported_at: new Date().toISOString(), profile: { username: u.username, email: u.email, role: u.role, created_at: u.created_at }, devices: lic || [], tickets: tk.data || [], transactions: trx.data || [], referrals: ref.data || [], backups: bk.data || [], prefs: await getSetting(sb, 'prefs:' + u.id, {}) });
}
export async function referralLeaderboard(req, body, sb, auth) {
  await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const { data, error } = await sb.from('referral_uses').select('referrer_id').limit(5000);
  if (error && !miss(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat peringkat.');
  const c = new Map(); (data || []).forEach(r => c.set(r.referrer_id, (c.get(r.referrer_id) || 0) + 1));
  const top = [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const { data: us } = top.length ? await sb.from('user_accounts').select('id,username').in('id', top.map(x => x[0])) : { data: [] };
  const nm = new Map((us || []).map(u => [String(u.id), u.username]));
  const masked = id => { const n = nm.get(String(id)) || 'user'; return n.slice(0, 2) + '•••' + n.slice(-1); };
  const mine = c.get(String(auth.sub)) || 0, rank = [...c.values()].filter(v => v > mine).length + 1;
  return ok({ top: top.map(([id, n], i) => ({ rank: i + 1, name: masked(id), count: n, me: String(id) === String(auth.sub) })), my_count: mine, my_rank: mine ? rank : null });
}
export async function weeklySummary(req, body, sb, auth) {
  const u = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  return ok({ devices: await weeklyFor(sb, u.id) });
}
export async function weeklyFor(sb, userId) {
  const { data: lic } = await sb.from('licenses').select('device_id,status,exp_date,sppg_name').eq('user_id', userId).limit(20);
  const today = todayWIB(), since = addDays(today, -13), out = [];
  for (const l of lic || []) {
    const { data: h } = await sb.from('portion_history').select('day,besar,kecil,total_kpm').eq('device_id', normDev(l.device_id)).gte('day', since);
    const w = (a, b) => (h || []).filter(x => x.day >= a && x.day <= b).reduce((s, x) => ({ porsi: s.porsi + (x.besar || 0) + (x.kecil || 0), kpm: s.kpm + (x.total_kpm || 0), hari: s.hari + 1 }), { porsi: 0, kpm: 0, hari: 0 });
    const days = l.exp_date ? Math.ceil((new Date(l.exp_date) - new Date(today)) / 864e5) : null;
    out.push({ device_id: l.device_id, sppg_name: l.sppg_name || '', exp_date: l.exp_date, days_left: days, warn: days !== null && days >= 0 && days <= 7 && !String(l.exp_date).startsWith('2099'), this_week: w(addDays(today, -6), today), last_week: w(addDays(today, -13), addDays(today, -7)) });
  }
  return out;
}
export async function releaseInfo(req, body, sb, auth) {
  await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const { data } = await sb.from('releases').select('version,download_url,changelog,updated_at').order('id', { ascending: false }).limit(6);
  return ok({ releases: data || [] });
}

/* ===================== ANALITIK ADMIN ===================== */
export async function adminReconcile(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'payments');
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: q }, { data: t }] = await Promise.all([
    sb.from('qris_payments').select('ref,device_id,amount,status,created_at,expires_at').gte('created_at', since).limit(1000),
    sb.from('transactions').select('device_id,amount,created_at,status').gte('created_at', since).limit(1000)]);
  const items = [];
  const pend = (q || []).filter(x => x.status === 'pending');
  const byAmt = new Map(); pend.forEach(x => byAmt.set(x.amount, [...(byAmt.get(x.amount) || []), x]));
  byAmt.forEach((arr, amt) => { if (arr.length > 1) items.push({ type: 'nominal_ganda', level: 'warn', detail: `${arr.length} pembayaran pending dengan nominal sama Rp ${Number(amt).toLocaleString('id-ID')}`, refs: arr.map(x => x.ref) }); });
  pend.filter(x => new Date(x.expires_at) < new Date()).forEach(x => items.push({ type: 'kedaluwarsa', level: 'info', detail: `Pending kedaluwarsa: ${x.ref} (${x.device_id}) Rp ${Number(x.amount).toLocaleString('id-ID')}`, refs: [x.ref] }));
  const seen = new Map();
  (t || []).forEach(x => { const k = `${normDev(x.device_id)}|${x.amount}`; const prev = seen.get(k); if (prev && Math.abs(new Date(x.created_at) - new Date(prev)) < 15 * 60e3) items.push({ type: 'transaksi_ganda', level: 'warn', detail: `Dua transaksi serupa dalam 15 menit: ${x.device_id} Rp ${Number(x.amount).toLocaleString('id-ID')}`, refs: [] }); seen.set(k, x.created_at); });
  const paid = (q || []).filter(x => x.status === 'paid');
  return ok({ summary: { qris_paid: paid.length, qris_pending: pend.length, transaksi_sukses: (t || []).filter(x => !x.status || x.status === 'success').length, nominal_qris: paid.reduce((s, x) => s + Number(x.amount || 0), 0) }, items: items.slice(0, 50) });
}
export async function adminChurn(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const base = await loadBase(sb), today = todayWIB(), rows = [];
  base.usr.filter(u => roleOf(u) === 'user').forEach(u => {
    const s = memberOf(base, u, today);
    const lic = base.lic.filter(l => String(l.user_id) === String(u.id));
    const best = lic.map(l => l.exp_date).filter(Boolean).sort().pop();
    let risk = 0, why = [];
    if (s.has('hampir_habis')) { risk += 50; why.push('masa aktif ≤ 7 hari'); }
    if (s.has('kedaluwarsa')) { risk += 40; why.push('sudah kedaluwarsa'); }
    if (s.has('trial')) { risk += 20; why.push('masih trial, belum bayar'); }
    if (s.has('tidur')) { risk += 15; why.push('akun lama tanpa lisensi aktif'); }
    if (risk >= 40) rows.push({ id: u.id, username: u.username, email: u.email, exp: best || null, risk: Math.min(100, risk), why });
  });
  return ok({ users: rows.sort((a, b) => b.risk - a.risk).slice(0, 50) });
}

/* ===================== BATAS PERANGKAT KELUARGA / TIM ===================== */
export const DEVICE_TIERS = { personal: 3, keluarga: 5, tim: 10 };
const inferTier = (n) => (n <= 3 ? 'personal' : n <= 5 ? 'keluarga' : n <= 10 ? 'tim' : 'kustom');
const clampLim = (v, fb, max = 50) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(max, n) : fb;
};

export async function getDefaultDeviceLimit(sb) {
  const d = await getSetting(sb, 'device_limit_default', null);
  return clampLim(d?.max_devices, MAX_DEVICES_PER_ACCOUNT, 20);
}

export async function getDeviceLimitInfo(sb, user) {
  const defMax = await getDefaultDeviceLimit(sb);
  const cfg = user?.id ? await getSetting(sb, 'devlimit:' + user.id, null) : null;
  const colMax = user?.max_devices != null ? clampLim(user.max_devices, 0, 50) : 0;
  const maxDevices = cfg && cfg.max_devices != null ? clampLim(cfg.max_devices, defMax, 50) : (colMax || defMax);
  const tier = ['personal', 'keluarga', 'tim', 'kustom'].includes(cfg?.tier) ? cfg.tier : inferTier(maxDevices);
  return { max_devices: maxDevices, tier, tier_name: tier === 'kustom' && cfg?.tier_name ? String(cfg.tier_name) : '', note: cfg?.note ? String(cfg.note) : '', custom: !!(cfg && cfg.max_devices != null), default_max: defMax, updated_at: cfg?.updated_at || null, updated_by: cfg?.updated_by || null };
}

export async function adminDeviceLimitsGet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'users');
  const default_max = await getDefaultDeviceLimit(sb);
  const idx = await getSetting(sb, 'devlimit_index', []);
  const ids = [...new Set((Array.isArray(idx) ? idx : []).map(x => String(x)).filter(Boolean))].slice(0, 200);
  if (!ids.length) return ok({ default_max, limits: [], tiers: DEVICE_TIERS });
  const keys = ids.map(id => 'devlimit:' + id);
  const [{ data: cfgs }, { data: users }] = await Promise.all([
    sb.from('app_settings').select('key,value,updated_at,updated_by').in('key', keys),
    sb.from('user_accounts').select('id,username,email,role,device_ids,device_id').in('id', ids)
  ]);
  const uMap = new Map((users || []).map(u => [String(u.id), u]));
  const limits = (cfgs || []).map(c => {
    const uid = String(c.key).replace(/^devlimit:/, '');
    const u = uMap.get(uid);
    const v = c.value || {};
    if (!u || v.max_devices == null) return null;
    const max_devices = clampLim(v.max_devices, default_max, 50);
    const devs = normalizeDeviceIds(u.device_ids ?? u.device_id, max_devices);
    return {
      user_id: u.id, username: u.username, email: u.email, role: u.role,
      used_devices: devs.length, max_devices,
      tier: ['personal', 'keluarga', 'tim', 'kustom'].includes(v.tier) ? v.tier : inferTier(max_devices),
      tier_name: v.tier === 'kustom' ? v.tier_name || '' : '', note: v.note || '', updated_at: v.updated_at || c.updated_at || null, updated_by: v.updated_by || c.updated_by || null
    };
  }).filter(Boolean);
  return ok({ default_max, limits, tiers: DEVICE_TIERS });
}

export async function adminDeviceLimitSet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'users');
  const uid = cleanStr(body.user_id, 60);
  if (!uid) throw new ApiError(400, 'VALIDATION', 'user_id wajib diisi.');
  const { data: u } = await sb.from('user_accounts').select('id,username,email,role,device_ids,device_id').eq('id', uid).maybeSingle();
  if (!u) throw new ApiError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');

  const idx = await getSetting(sb, 'devlimit_index', []);
  const set = new Set(Array.isArray(idx) ? idx.map(String) : []);

  if (body.reset === true) {
    await sb.from('app_settings').delete().eq('key', 'devlimit:' + u.id);
    set.delete(String(u.id));
    await setSetting(sb, 'devlimit_index', [...set], me.username);
    const default_max = await getDefaultDeviceLimit(sb);
    await auditLog(sb, req, me, 'device_limit_set', u.username, { reset: true, max_devices: default_max });
    return ok({ message: `Batas perangkat @${u.username} dikembalikan ke default (${default_max}).`, user_id: u.id, max_devices: default_max, tier: inferTier(default_max), custom: false });
  }

  const tierIn = cleanStr(body.tier, 20).toLowerCase();
  let maxDevices;
  if (body.max_devices != null && body.max_devices !== '') {
    const raw = Number(body.max_devices);
    if (!Number.isFinite(raw) || raw < 1 || raw > 50) throw new ApiError(400, 'VALIDATION', 'Batas perangkat harus 1–50.');
    maxDevices = Math.round(raw);
  } else if (tierIn in DEVICE_TIERS) {
    maxDevices = DEVICE_TIERS[tierIn];
  } else {
    throw new ApiError(400, 'VALIDATION', 'Isi jumlah maksimal perangkat (1–50) atau pilih paket.');
  }
  const tier = ['personal', 'keluarga', 'tim', 'kustom'].includes(tierIn) ? tierIn : inferTier(maxDevices);
  const note = cleanStr(body.note, 120);
  let tier_name = '';
  if (body.tier_name != null && String(body.tier_name).trim() !== '') {
    if (roleOf(me) !== 'developer') throw new ApiError(403, 'FORBIDDEN', 'Nama tim kustom hanya dapat diisi developer.');
    if (tier !== 'kustom') throw new ApiError(400, 'VALIDATION', 'Nama kustom hanya untuk paket Kustom.');
    tier_name = cleanStr(body.tier_name, 40).replace(/[<>]/g, '');
    if (tier_name.length < 2) throw new ApiError(400, 'VALIDATION', 'Nama tim kustom minimal 2 karakter.');
  } else if (tier === 'kustom' && roleOf(me) !== 'developer') {
    const prev = await getSetting(sb, 'devlimit:' + u.id, null); tier_name = prev?.tier_name || '';
  }
  const val = { max_devices: maxDevices, tier, tier_name, note, updated_at: new Date().toISOString(), updated_by: me.username };
  await setSetting(sb, 'devlimit:' + u.id, val, me.username);
  set.add(String(u.id));
  await setSetting(sb, 'devlimit_index', [...set], me.username);
  await auditLog(sb, req, me, 'device_limit_set', u.username, { max_devices: maxDevices, tier, tier_name, note });
  return ok({ message: `Batas perangkat @${u.username} diatur ke ${maxDevices} slot (${tier}).`, user_id: u.id, username: u.username, max_devices: maxDevices, tier, tier_name, note, custom: true });
}

export async function adminDefaultDeviceLimitSet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const raw = Number(body.max_devices);
  if (!Number.isFinite(raw) || raw < 1 || raw > 20) throw new ApiError(400, 'VALIDATION', 'Batas default harus antara 1 dan 20.');
  const max_devices = Math.round(raw);
  await setSetting(sb, 'device_limit_default', { max_devices }, me.username);
  await auditLog(sb, req, me, 'device_limit_default_set', String(max_devices), {});
  return ok({ message: `Batas perangkat default diubah menjadi ${max_devices}.`, default_max: max_devices });
}


/* ===================== PERAN PENGGUNA (developer saja) ===================== */
export async function devSetRole(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const role = cleanStr(body.role, 12).toLowerCase();
  if (!['user', 'admin'].includes(role)) throw new ApiError(400, 'VALIDATION', 'Peran harus "user" atau "admin".');
  const uname = cleanStr(body.username, 60), uid = cleanStr(body.user_id, 64);
  if (!uname && !uid) throw new ApiError(400, 'VALIDATION', 'Pengguna belum dipilih.');
  let q = sb.from('user_accounts').select('id,username,email,role');
  q = uid ? q.eq('id', uid) : q.ilike('username', uname.replace(/[%,()]/g, ''));
  const { data: t, error } = await q.maybeSingle();
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal mencari pengguna.');
  if (!t) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (String(t.id) === String(me.id)) throw new ApiError(400, 'VALIDATION', 'Tidak bisa mengubah peran akun sendiri.');
  const cur = String(t.role || 'user').toLowerCase();
  if (cur === 'developer') throw new ApiError(403, 'FORBIDDEN', 'Peran developer tidak dapat diubah dari sini.');
  if (cur === role) return ok({ message: `@${t.username} sudah berperan ${role}.`, user: { id: t.id, username: t.username, role } });
  const { error: uErr } = await sb.from('user_accounts').update({ role }).eq('id', t.id);
  if (uErr) throw new ApiError(500, 'DB_ERROR', 'Gagal mengubah peran.');
  /* paksa login ulang agar token baru memuat peran terbaru */
  await sb.from('auth_sessions').update({ revoked_at: new Date().toISOString() }).eq('user_id', String(t.id)).is('revoked_at', null);
  await auditLog(sb, req, me, role === 'admin' ? 'role_promote' : 'role_demote', t.username, { from: cur, to: role });
  return ok({ message: role === 'admin' ? `@${t.username} sekarang Admin. Ia perlu login ulang.` : `@${t.username} dikembalikan menjadi User.`, user: { id: t.id, username: t.username, role } });
}
export async function devStaffList(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  const { data, error } = await sb.from('user_accounts').select('id,username,email,role,created_at').in('role', ['admin', 'developer']).order('created_at', { ascending: true }).limit(100);
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat daftar tim.');
  const staff = [];
  for (const u of data || []) {
    let allow = null;
    if (u.role === 'admin') { const c = await getSetting(sb, 'perm:' + u.id, null); allow = c && Array.isArray(c.allow) ? c.allow : ADMIN_PERMS; }
    staff.push({ ...u, allow });
  }
  return ok({ staff, all_perms: ADMIN_PERMS });
}
