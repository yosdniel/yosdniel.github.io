/**
 * Fitur tambahan portal: trial, QRIS statis→dinamis (cadangan), riwayat & struk,
 * grafik porsi, dashboard admin, log audit.
 * Migrasi: supabase/migrations/20261212_features.sql
 */
import crypto from 'node:crypto';
import { ApiError, cleanStr, clientIp } from './core.js';

const roleOf = u => String(u?.role || 'user').toLowerCase();
const todayWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const addDays = (ymd, n) => { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const normDev = v => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
const tableMissing = e => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));

/* ---------------- pengaturan aplikasi (app_settings) & izin admin ---------------- */
export async function getSetting(sb, key, def = null) {
  try {
    const { data, error } = await sb.from('app_settings').select('value').eq('key', key).maybeSingle();
    if (error) return def;
    return data && data.value != null ? data.value : def;
  } catch { return def; }
}
export async function setSetting(sb, key, value, by = '') {
  const { error } = await sb.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString(), updated_by: String(by || '').slice(0, 80) }, { onConflict: 'key' });
  if (error) {
    if (tableMissing(error)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261215_ops.sql dahulu.');
    throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan pengaturan.');
  }
}
export const ADMIN_PERMS = ['tickets', 'payments', 'users', 'broadcast', 'audit'];
/** Developer selalu boleh. Admin boleh kecuali developer membatasi izinnya (perm:<id>.allow). */
export async function needPerm(sb, user, perm) {
  if (roleOf(user) === 'developer') return true;
  const cfg = await getSetting(sb, 'perm:' + user.id, null);
  if (cfg && Array.isArray(cfg.allow) && !cfg.allow.includes(perm)) throw new ApiError(403, 'NO_PERMISSION', `Anda tidak punya izin "${perm}". Hubungi developer.`);
  return true;
}
export async function flagOn(sb, name, seed = '') {
  const f = (await getSetting(sb, 'flags', {}))[name];
  if (!f) return true;                       // flag belum diatur = aktif
  if (f.on === false) return false;
  const pct = Number(f.percent);
  if (Number.isFinite(pct) && pct < 100) {
    let h = 0; const t = String(seed || ''); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return (h % 100) < pct;
  }
  return true;
}
/* ---------------- kode promo ---------------- */
export function promoCalc(row, nominal) {
  if (!row || row.active === false) return { ok: false, msg: 'Kode promo tidak aktif.' };
  if (row.expires_at && new Date(row.expires_at) < new Date()) return { ok: false, msg: 'Kode promo sudah kedaluwarsa.' };
  if (row.max_uses > 0 && row.used_count >= row.max_uses) return { ok: false, msg: 'Kuota kode promo habis.' };
  const disc = row.kind === 'amount' ? Number(row.value) : Math.floor(nominal * Math.min(90, Number(row.value)) / 100);
  return { ok: true, discount: Math.max(0, Math.min(disc, nominal - 1000)) };
}

/* ---------------- QRIS statis → dinamis ---------------- */
export function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function parseTlv(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    const id = s.slice(i, i + 2), len = parseInt(s.slice(i + 2, i + 4), 10);
    if (!/^\d{2}$/.test(id) || isNaN(len)) throw new Error('Format QRIS tidak valid.');
    const val = s.slice(i + 4, i + 4 + len);
    if (val.length !== len) throw new Error('Format QRIS tidak valid.');
    out.push([id, val]); i += 4 + len;
  }
  return out;
}
/** Ubah payload QRIS statis menjadi dinamis dengan nominal tertentu. */
export function qrisStaticToDynamic(staticPayload, amount) {
  const raw = String(staticPayload || '').trim();
  if (raw.length < 30) throw new Error('QRIS statis belum dikonfigurasi.');
  const tags = parseTlv(raw).filter(([id]) => id !== '63' && id !== '54');
  const amt = String(Math.round(Number(amount)));
  if (!/^[1-9]\d{2,9}$/.test(amt)) throw new Error('Nominal tidak valid.');
  const set = tags.map(([id, v]) => (id === '01' ? [id, '12'] : [id, v]));
  const at = set.findIndex(([id]) => Number(id) > 54);
  const item = ['54', amt];
  if (at === -1) set.push(item); else set.splice(at, 0, item);
  const body = set.map(([id, v]) => id + String(v.length).padStart(2, '0') + v).join('') + '6304';
  return body + crc16(body);
}

/* ---------------- helper peran & audit ---------------- */
export async function requireRole(sb, auth, roles) {
  const { data: user } = await sb.from('user_accounts').select('*').eq('id', auth.sub).maybeSingle();
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.');
  if (!roles.includes(roleOf(user))) throw new ApiError(403, 'FORBIDDEN', 'Akses ditolak untuk peran akun ini.');
  return user;
}
export async function auditLog(sb, req, actor, action, target = '', detail = {}) {
  try {
    await sb.from('audit_log').insert({
      actor: String(actor?.username || actor?.id || actor || 'system').slice(0, 80),
      actor_role: actor?.role ? roleOf(actor) : null,
      action: String(action).slice(0, 60), target: String(target || '').slice(0, 120),
      detail, ip: req ? clientIp(req) : null
    });
  } catch (e) { if (!tableMissing(e)) console.warn('auditLog:', e.message); }
}

async function ownedDevices(sb, userId) {
  const { data } = await sb.from('licenses').select('device_id').eq('user_id', userId);
  const { data: u } = await sb.from('user_accounts').select('device_ids,device_id').eq('id', userId).maybeSingle();
  const set = new Set((data || []).map(r => normDev(r.device_id)));
  (Array.isArray(u?.device_ids) ? u.device_ids : []).forEach(d => set.add(normDev(d)));
  if (u?.device_id) set.add(normDev(u.device_id));
  set.delete('');
  return [...set];
}

/* ---------------- perpanjang lisensi (dipakai QRIS manual) ---------------- */
async function extendLicense(sb, deviceId, days) {
  const { data: lic } = await sb.from('licenses').select('*').eq('device_id', deviceId).maybeSingle();
  if (!lic) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device ID tidak ditemukan.');
  const today = todayWIB();
  const cur = /^\d{4}-\d{2}-\d{2}$/.test(lic.exp_date || '') ? lic.exp_date : today;
  const exp = cur.startsWith('2099') ? cur : addDays(cur > today ? cur : today, Number(days));
  const nonce = crypto.randomBytes(3).toString('hex').toUpperCase();
  const keep = ['revoked', 'hold', 'disabled'].includes(String(lic.status || '').toLowerCase());
  const patch = { exp_date: exp, status: keep ? String(lic.status).toLowerCase() : 'active', license_key: `${exp}|${deviceId}|AutoPayment|MINDSTUDIO2026|${nonce}` };
  const { error } = await sb.from('licenses').update(patch).eq('device_id', deviceId);
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memperpanjang lisensi.');
  return exp;
}

async function priceFor(sb, days) {
  const { data } = await sb.from('packages').select('*').eq('hari', Number(days)).limit(1).maybeSingle();
  if (!data) throw new ApiError(404, 'PACKAGE_NOT_FOUND', 'Paket tidak ditemukan.');
  const normal = Number(data.harga || data.price || 0);
  let final = normal;
  const until = data.discount_until;
  const active = !(until && /^\d{4}-\d{2}-\d{2}$/.test(until) && todayWIB() > until);
  const dv = Number(data.discount_value || 0);
  if (active && data.discount_type === 'percent' && dv > 0) final = Math.max(0, normal - Math.round(normal * dv / 100));
  else if (active && data.discount_type === 'nominal' && dv > 0) final = Math.max(0, normal - dv);
  else if (active && data.final_price != null) final = Number(data.final_price);
  if (!final || final < 1000) throw new ApiError(400, 'BAD_PRICE', 'Harga paket tidak valid.');
  return final;
}

/* ================= HANDLER PUBLIK ================= */
/** Daftar QRIS statis: yang disimpan developer di DB + (opsional) QRIS_STATIC dari env Vercel. */
export async function qrisEntries(sb) {
  const list = await getSetting(sb, 'qris_list', []);
  const out = (Array.isArray(list) ? list : []).filter(x => x && x.id && x.payload);
  if (process.env.QRIS_STATIC && !out.some(x => x.id === 'env')) out.unshift({ id: 'env', label: 'QRIS bawaan (env Vercel)', payload: process.env.QRIS_STATIC, env: true });
  return out;
}
/** Metode pembayaran aktif: 'tokopay' | id QRIS statis | null (belum dipilih developer = mode lama: keduanya tersedia). */
export async function paymentActive(sb) { const c = await getSetting(sb, 'payment', null); return c && c.active ? String(c.active) : null; }
export async function paymentConfig(req, body, sb) {
  const active = await paymentActive(sb), entries = await qrisEntries(sb);
  let mode = 'both', label = '';
  if (active === 'tokopay') mode = 'tokopay';
  else if (active) { const e = entries.find(x => x.id === active); if (e) { mode = 'static'; label = e.label || 'QRIS'; } }
  return { status: 200, body: { success: true, mode, label, static_available: entries.length > 0 } };
}
export async function qrisCreate(req, body, sb) {
  const active = await paymentActive(sb), entries = await qrisEntries(sb);
  if (active === 'tokopay') throw new ApiError(409, 'METHOD_DISABLED', 'Pembayaran QRIS manual sedang tidak digunakan. Gunakan QRIS utama.');
  const chosen = active ? entries.find(x => x.id === active) : entries[0];
  const staticQris = chosen && chosen.payload;
  if (!staticQris) throw new ApiError(503, 'QRIS_NOT_CONFIGURED', 'QRIS belum dikonfigurasi oleh developer.');
  const dev = normDev(body.device_id);
  const days = Number(body.paket_hari);
  if (!dev || !Number.isFinite(days) || days < 1) throw new ApiError(400, 'VALIDATION', 'Device ID dan paket wajib diisi.');
  const { data: lic } = await sb.from('licenses').select('device_id,status').eq('device_id', dev).maybeSingle();
  if (!lic) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device ID tidak ditemukan.');
  if (String(lic.status).toLowerCase() === 'revoked') throw new ApiError(403, 'REVOKED', 'Device ID diblokir.');
  const { data: pend } = await sb.from('qris_payments').select('id').eq('device_id', dev).eq('status', 'pending')
    .gt('expires_at', new Date().toISOString());
  if ((pend || []).length >= 3) throw new ApiError(429, 'TOO_MANY_PENDING', 'Masih ada pembayaran QRIS yang menunggu. Selesaikan atau tunggu kedaluwarsa.');
  let base = await priceFor(sb, days);
  const promoCode = cleanStr(body.promo_code, 30).toUpperCase();
  if (promoCode) {
    const { data: pr } = await sb.from('promo_codes').select('*').eq('code', promoCode).maybeSingle();
    const pc = promoCalc(pr, base);
    if (!pc.ok) throw new ApiError(400, 'PROMO_INVALID', pc.msg);
    // Lepaskan kode dari pembayaran lama yang sudah kedaluwarsa pada perangkat ini (jika belum pernah dicek).
    const { data: stale } = await sb.from('qris_payments').select('ref,promo_code').eq('device_id', dev).eq('status', 'pending').not('promo_code', 'is', null).lt('expires_at', new Date().toISOString());
    for (const x of (stale || [])) {
      await sb.from('promo_redemptions').delete().eq('code', x.promo_code).eq('device_id', dev).then(() => {}, () => {});
      await sb.from('qris_payments').update({ promo_code: null }).eq('ref', x.ref).then(() => {}, () => {});
    }
    // Satu kode hanya sekali per perangkat: baris unik (kode, perangkat) juga mengunci pemakaian bersamaan.
    const { error: rdErr } = await sb.from('promo_redemptions').insert({ code: promoCode, device_id: dev });
    if (rdErr) {
      if (String(rdErr.code) === '23505' || /duplicate|unique/i.test(rdErr.message || '')) throw new ApiError(409, 'PROMO_ALREADY_USED', 'Kode promo ini sudah pernah dipakai untuk perangkat ini.');
      throw new ApiError(500, 'DB_ERROR', 'Gagal memproses kode promo.');
    }
    base -= pc.discount;
    // Pembaruan bersyarat: hanya berhasil bila jumlah pemakaian belum berubah (mencegah pemakaian melebihi batas saat permintaan bersamaan).
    const { data: used } = await sb.from('promo_codes').update({ used_count: (pr.used_count || 0) + 1 }).eq('code', promoCode).eq('used_count', pr.used_count || 0).select('code');
    if (!used || !used.length) {
      await sb.from('promo_redemptions').delete().eq('code', promoCode).eq('device_id', dev);
      throw new ApiError(409, 'PROMO_BUSY', 'Kode promo sedang dipakai. Coba lagi.');
    }
  }
  let amount = 0;
  for (let i = 0; i < 20 && !amount; i++) {
    const cand = base + 1 + crypto.randomInt(0, 99);   // kode unik 1-99 untuk pencocokan mutasi
    const { data: dup } = await sb.from('qris_payments').select('id').eq('amount', cand).eq('status', 'pending')
      .gt('expires_at', new Date().toISOString()).limit(1);
    if (!dup || !dup.length) amount = cand;
  }
  if (!amount) throw new ApiError(503, 'BUSY', 'Sistem sibuk, coba lagi sebentar.');
  let payload;
  try { payload = qrisStaticToDynamic(staticQris, amount); }
  catch (e) { throw new ApiError(503, 'QRIS_NOT_CONFIGURED', e.message); }
  const ref = 'Q' + crypto.randomBytes(5).toString('hex').toUpperCase();
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const { error } = await sb.from('qris_payments').insert({ ref, device_id: dev, paket_hari: days, base_amount: base, amount, payload, status: 'pending', expires_at: expires, promo_code: promoCode || null });
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal membuat pembayaran.');
  notifyPendingQris({ ref, device_id: dev, paket_hari: days, amount, expires_at: expires, label: (chosen && chosen.label) || 'QRIS cadangan' }).catch(() => {});
  return { status: 200, body: { success: true, ref, amount, base_amount: base, payload, expires_at: expires, manual_verification: true,
    message: 'Bayar sesuai nominal persis. Aktivasi diproses setelah admin memverifikasi mutasi.' } };
}
export async function qrisStatus(req, body, sb) {
  const ref = cleanStr(body.ref, 20);
  const { data } = await sb.from('qris_payments').select('ref,status,amount,paket_hari,expires_at,device_id,promo_code').eq('ref', ref).maybeSingle();
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Referensi tidak ditemukan.');
  const expired = data.status === 'pending' && new Date(data.expires_at) < new Date();
  // Pembayaran kedaluwarsa: kode promo dilepas agar bisa dipakai lagi untuk perangkat ini.
  if (expired && data.promo_code) {
    await sb.from('promo_redemptions').delete().eq('code', data.promo_code).eq('device_id', data.device_id).then(() => {}, () => {});
    await sb.from('qris_payments').update({ promo_code: null }).eq('ref', ref).then(() => {}, () => {});
  }
  return { status: 200, body: { success: true, ref: data.ref, status: expired ? 'expired' : data.status, amount: data.amount } };
}

/* ================= HANDLER SESI ================= */
export async function trialStart(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  if (user.email_verified === false || user.is_verified === false) throw new ApiError(403, 'EMAIL_UNVERIFIED', 'Verifikasi email dahulu untuk memakai trial.');
  const dev = normDev(body.device_id);
  if (!dev) throw new ApiError(400, 'VALIDATION', 'Device ID wajib diisi.');
  const owned = await ownedDevices(sb, user.id);
  if (!owned.includes(dev)) throw new ApiError(403, 'NOT_OWNER', 'Tautkan Device ID ke akun Anda terlebih dahulu.');
  const [{ data: u1 }, { data: u2 }] = await Promise.all([
    sb.from('trials').select('id').eq('device_id', dev).limit(1),
    sb.from('trials').select('id').eq('user_id', String(user.id)).limit(1)]);
  if ((u1 && u1.length) || (u2 && u2.length)) throw new ApiError(409, 'TRIAL_USED', 'Trial hanya tersedia satu kali per akun dan perangkat.');
  const { data: paid } = await sb.from('transactions').select('id').eq('device_id', dev).limit(1);
  if (paid && paid.length) throw new ApiError(409, 'NOT_NEW', 'Trial hanya untuk pengguna baru.');
  const { data: lic } = await sb.from('licenses').select('*').eq('device_id', dev).maybeSingle();
  const today = todayWIB();
  if (lic && lic.exp_date && lic.exp_date >= today && String(lic.status).toLowerCase() === 'active') throw new ApiError(409, 'ALREADY_ACTIVE', 'Lisensi sudah aktif.');
  if (lic && String(lic.status).toLowerCase() === 'revoked') throw new ApiError(403, 'REVOKED', 'Device ID diblokir.');
  const exp = addDays(today, 1);
  const nonce = crypto.randomBytes(3).toString('hex').toUpperCase();
  const patch = { exp_date: exp, status: 'active', license_key: `${exp}|${dev}|Trial|MINDSTUDIO2026|${nonce}`, user_id: user.id };
  const q = lic ? sb.from('licenses').update(patch).eq('device_id', dev)
                : sb.from('licenses').insert({ device_id: dev, client_name: user.username || 'Trial', ...patch });
  const { error } = await q;
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal mengaktifkan trial.');
  const { error: te } = await sb.from('trials').insert({ device_id: dev, user_id: String(user.id), started_at: new Date().toISOString(), exp_date: exp });
  if (te && !tableMissing(te)) console.warn('trial log:', te.message);
  await auditLog(sb, req, user, 'trial_started', dev, { exp });
  return { status: 200, body: { success: true, exp_date: exp, message: 'Trial 24 jam aktif.' } };
}
export async function trialStatus(req, body, sb, auth) {
  const owned = await ownedDevices(sb, auth.sub);
  const { data: t } = await sb.from('trials').select('device_id,started_at,exp_date').eq('user_id', String(auth.sub)).limit(1);
  const used = !!(t && t.length);
  const { data: paid } = owned.length ? await sb.from('transactions').select('id').in('device_id', owned).limit(1) : { data: [] };
  return { status: 200, body: { success: true, eligible: !used && !(paid && paid.length) && owned.length > 0, used, trial: used ? t[0] : null, devices: owned } };
}

export async function myTransactions(req, body, sb, auth) {
  const owned = await ownedDevices(sb, auth.sub);
  if (!owned.length) return { status: 200, body: { success: true, transactions: [] } };
  const { data, error } = await sb.from('transactions').select('*').in('device_id', owned).order('created_at', { ascending: false }).limit(100);
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat riwayat pembayaran.');
  const list = (data || []).map(t => ({
    id: t.id, receipt_no: 'MS-' + String(t.id ?? t.reff_id ?? '').toString().replace(/[^A-Za-z0-9]/g, '').slice(-8).toUpperCase().padStart(6, '0'),
    device_id: t.device_id, amount: Number(t.amount || 0), paket_hari: t.paket_hari, status: t.status || 'success',
    reff_id: t.reff_id || null, created_at: t.created_at || null
  }));
  return { status: 200, body: { success: true, transactions: list } };
}

export async function portionHistory(req, body, sb, auth) {
  const dev = normDev(body.device_id);
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const owned = await ownedDevices(sb, user.id);
  if (!dev || (!owned.includes(dev) && roleOf(user) !== 'developer')) throw new ApiError(403, 'NOT_OWNER', 'Device ID bukan milik akun ini.');
  const since = addDays(todayWIB(), -Math.min(90, Math.max(7, Number(body.days) || 30)));
  const { data, error } = await sb.from('portion_history').select('day,besar,kecil,total_kpm,libur').eq('device_id', dev).gte('day', since).order('day', { ascending: true });
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat grafik.');
  return { status: 200, body: { success: true, points: data || [] } };
}

/* ================= ADMIN ================= */
export async function adminDashboard(req, body, sb, auth) {
  await requireRole(sb, auth, ['admin', 'developer']);
  const span = Math.min(60, Math.max(7, Number(body.days) || 14));
  const today = todayWIB(), d7 = addDays(today, 7), since14 = addDays(today, -(span - 1));
  const [{ data: lics }, { data: trx }, { data: users }, { data: trials }, { data: qp }, { count: usersTotal }] = await Promise.all([
    sb.from('licenses').select('device_id,status,exp_date,sppg_name').limit(5000),
    sb.from('transactions').select('device_id,amount,paket_hari,created_at,status').gte('created_at', since14 + 'T00:00:00').limit(5000),
    sb.from('user_accounts').select('id,created_at').gte('created_at', since14 + 'T00:00:00').limit(5000),
    sb.from('trials').select('device_id,started_at').limit(5000),
    sb.from('qris_payments').select('ref').eq('status', 'pending').gt('expires_at', new Date().toISOString()),
    sb.from('user_accounts').select('id', { count: 'exact', head: true })
  ]);
  const L = lics || [], T = (trx || []).filter(t => !t.status || t.status === 'success');
  const days = []; for (let i = span - 1; i >= 0; i--) days.push(addDays(today, -i));
  const rev = Object.fromEntries(days.map(d => [d, 0])), nu = Object.fromEntries(days.map(d => [d, 0]));
  const wib = iso => iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : '';
  T.forEach(t => { const d = wib(t.created_at); if (d in rev) rev[d] += Number(t.amount || 0); });
  (users || []).forEach(u => { const d = wib(u.created_at); if (d in nu) nu[d]++; });
  const active = L.filter(l => String(l.status).toLowerCase() === 'active' && (l.exp_date || '') >= today).length;
  const expiring = L.filter(l => (l.exp_date || '') >= today && l.exp_date <= d7 && !l.exp_date.startsWith('2099'))
    .sort((a, b) => a.exp_date.localeCompare(b.exp_date)).slice(0, 10).map(l => ({ device_id: l.device_id, sppg_name: l.sppg_name || '', exp_date: l.exp_date }));
  const paidDevs = new Set((trx || []).map(t => normDev(t.device_id)));
  const trialDevs = (trials || []).map(t => normDev(t.device_id));
  const { data: allPaid } = trialDevs.length ? await sb.from('transactions').select('device_id').in('device_id', trialDevs.slice(0, 500)) : { data: [] };
  const converted = new Set((allPaid || []).map(t => normDev(t.device_id))).size;
  const sum = arr => arr.reduce((a, b) => a + b, 0);
  const revArr = days.map(d => rev[d]);
  return { status: 200, body: { success: true, generated_at: new Date().toISOString(), summary: {
    licenses_total: L.length, licenses_active: active, licenses_expired: L.length - active,
    revenue_today: rev[today] || 0, revenue_7d: sum(revArr.slice(-7)), revenue_14d: sum(revArr), revenue_period: sum(revArr), period_days: span, users_total: usersTotal || 0,
    expiring_7d: L.filter(l => (l.exp_date || '') >= today && l.exp_date <= d7 && !l.exp_date.startsWith('2099')).length,
    new_users_14d: sum(Object.values(nu)), trials_total: trialDevs.length, trials_converted: converted,
    qris_pending: (qp || []).length, paid_devices_14d: paidDevs.size },
    chart: { days, revenue: revArr, new_users: days.map(d => nu[d]) }, expiring } };
}
const RISKY = ['perms_set', 'payment_method_selected', 'flag_set', 'rollout_set', 'qris_deleted', 'qris_saved', 'maintenance_set', 'promo_saved', 'promo_deleted', 'broadcast', 'referral_cfg'];
export async function adminAudit(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'audit');
  const exp = body.export === true;
  let q = sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(exp ? 2000 : Math.min(300, Number(body.limit) || 100));
  const f = cleanStr(body.q, 60).replace(/[%,()]/g, '');
  if (f) q = q.or(`action.ilike.%${f}%,actor.ilike.%${f}%,target.ilike.%${f}%`);
  if (body.risky === true) q = q.in('action', RISKY);
  const tg = cleanStr(body.target, 120);
  if (tg) q = q.eq('target', tg);
  const { data, error } = await q;
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat log audit.');
  const logs = (data || []).map(l => ({ ...l, risky: RISKY.includes(l.action) }));
  if (exp) {
    const esc = v => '"' + String(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v).replace(/"/g, '""') + '"';
    const csv = ['waktu,aktor,peran,aksi,target,ip,berisiko,detail'].concat(logs.map(l => [l.created_at, l.actor, l.actor_role, l.action, l.target, l.ip, l.risky ? 'ya' : '', l.detail].map(esc).join(','))).join('\n');
    return { status: 200, body: { success: true, csv } };
  }
  return { status: 200, body: { success: true, logs } };
}
export async function adminQrisList(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'payments');
  const { data, error } = await sb.from('qris_payments').select('ref,device_id,paket_hari,amount,status,created_at,expires_at').order('created_at', { ascending: false }).limit(100);
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat data QRIS.');
  return { status: 200, body: { success: true, payments: data || [] } };
}
export async function adminQrisConfirm(req, body, sb, auth) {
  const admin = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, admin, 'payments');
  const ref = cleanStr(body.ref, 20), reject = body.reject === true;
  const { data: p } = await sb.from('qris_payments').select('*').eq('ref', ref).maybeSingle();
  if (!p) throw new ApiError(404, 'NOT_FOUND', 'Pembayaran tidak ditemukan.');
  if (p.status !== 'pending') throw new ApiError(409, 'NOT_PENDING', `Status pembayaran sudah ${p.status}.`);
  const { data: claimed } = await sb.from('qris_payments').update({ status: reject ? 'rejected' : 'paid', confirmed_by: admin.username || String(admin.id), confirmed_at: new Date().toISOString() })
    .eq('ref', ref).eq('status', 'pending').select('ref');
  if (!claimed || !claimed.length) throw new ApiError(409, 'NOT_PENDING', 'Pembayaran sudah diproses.');
  if (reject) { await auditLog(sb, req, admin, 'qris_rejected', p.device_id, { ref, amount: p.amount }); return { status: 200, body: { success: true, message: 'Pembayaran ditolak.' } }; }
  let exp;
  try { exp = await extendLicense(sb, p.device_id, p.paket_hari); }
  catch (e) { await sb.from('qris_payments').update({ status: 'pending', confirmed_by: null, confirmed_at: null }).eq('ref', ref); throw e; }
  await sb.from('transactions').insert({ device_id: p.device_id, amount: p.amount, paket_hari: p.paket_hari, status: 'success', reff_id: 'QRIS-' + ref });
  await auditLog(sb, req, admin, 'qris_confirmed', p.device_id, { ref, amount: p.amount, paket_hari: p.paket_hari, exp });
  return { status: 200, body: { success: true, exp_date: exp, message: 'Pembayaran dikonfirmasi, lisensi diperpanjang.' } };
}

/* ================= NOTIFIKASI ================= */
/** Pengguna menutup satu pengumuman: disimpan per akun agar tidak muncul lagi. */
export async function announcementDismiss(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const id = cleanStr(body.id, 60);
  if (!id) throw new ApiError(400, 'VALIDATION', 'ID pengumuman wajib diisi.');
  const key = 'ann_dismiss:' + user.id;
  const cur = await getSetting(sb, key, []).catch(() => []);
  const list = [...new Set([...(Array.isArray(cur) ? cur : []).map(String), id])].slice(-200);
  await setSetting(sb, key, list, String(user.username || user.id));
  return { status: 200, body: { success: true, dismissed: id } };
}
export async function notifications(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const list = [], today = todayWIB();
  const push = (id, level, title, text, view, at) => list.push({ id, level, title, text, view: view || null, at: at || new Date().toISOString() });
  const owned = await ownedDevices(sb, user.id);
  if (!owned.length && roleOf(user) === 'user') push('nodev', 'info', 'Tautkan perangkat', 'Tautkan Device ID untuk mengaktifkan lisensi dan backup cloud.', 'services');
  if (owned.length) {
    const { data: lics } = await sb.from('licenses').select('device_id,status,exp_date,sppg_name').in('device_id', owned);
    (lics || []).forEach((l) => {
      if (!l.exp_date || String(l.exp_date).startsWith('2099')) return;
      const left = Math.ceil((new Date(String(l.exp_date).slice(0, 10) + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 86400000);
      const nm = l.sppg_name || l.device_id;
      if (left < 0) push('exp-' + l.device_id, 'danger', 'Lisensi kedaluwarsa', `${nm} sudah kedaluwarsa. Perpanjang untuk memakai userscript lagi.`, 'services');
      else if (left <= 3) push('exp-' + l.device_id, 'danger', `Lisensi berakhir ${left === 0 ? 'hari ini' : left + ' hari lagi'}`, `${nm} segera berakhir.`, 'services');
      else if (left <= 7) push('exp-' + l.device_id, 'warn', `Lisensi berakhir ${left} hari lagi`, `${nm} akan berakhir pada ${l.exp_date}.`, 'services');
    });
  }
  try {
    const t = await trialStatus(req, body, sb, auth);
    if (t.body.eligible) push('trial', 'ok', 'Trial gratis 24 jam tersedia', 'Khusus pengguna baru. Mulai dari beranda.', 'overview');
  } catch { /* abaikan */ }
  try {
    const c = await referralCredits(sb, user.id);
    if (c.total > 0) push('refcredit', 'ok', `${c.total} bonus referral siap diklaim`, `Setara +${c.total * (await refCfg(sb)).days} hari masa aktif.`, 'rewards');
  } catch { /* tabel belum ada */ }
  const { data: rel } = await sb.from('releases').select('version,changelog,created_at,updated_at').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (rel && rel.version) push('rel-' + rel.version, 'info', `Versi userscript terbaru v${rel.version}`, String(rel.changelog || '').split('\n').find((x) => x.trim()) || 'Lihat perubahan terbaru.', 'help', rel.updated_at || rel.created_at);
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: act } = await sb.from('auth_activity').select('event,ip,created_at').eq('user_id', String(user.id)).gte('created_at', since).order('created_at', { ascending: false }).limit(20);
  const LBL = { password_changed: 'Password diubah', email_changed: 'Email diubah', password_reset: 'Password direset' };
  (act || []).forEach((a, i) => { if (LBL[a.event]) push('sec-' + a.event + '-' + i, 'info', LBL[a.event], `Dari IP ${a.ip || '-'}. Jika bukan Anda, ganti password sekarang.`, 'security', a.created_at); });
  if (['admin', 'developer'].includes(roleOf(user))) {
    const { data: qp } = await sb.from('qris_payments').select('ref').eq('status', 'pending').gt('expires_at', new Date().toISOString());
    if (qp && qp.length) push('qris', 'warn', `${qp.length} pembayaran QRIS menunggu`, 'Cocokkan dengan mutasi lalu konfirmasi.', 'qris');
  }
  if (['admin', 'developer'].includes(roleOf(user))) {
    try {
      const { data: rep } = await sb.from('autopilot_reports').select('id,created_at,summary,counts').order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (rep && Date.now() - new Date(rep.created_at) < 36 * 3600e3 && (rep.counts?.total || 0) > 0) push('ap-' + rep.id, rep.counts.danger ? 'danger' : 'warn', `Autopilot: ${rep.counts.total} temuan`, rep.summary, 'autopilot', rep.created_at);
    } catch { /* tabel belum ada */ }
  }
  try {
    const { data: mine } = await sb.from('support_tickets').select('id,code,subject,status,updated_at').eq('user_id', String(user.id)).in('status', ['waiting_user', 'resolved']);
    (mine || []).forEach((t) => push('tk-' + t.id + '-' + t.status, t.status === 'waiting_user' ? 'warn' : 'ok', t.status === 'waiting_user' ? `Admin membalas tiket ${t.code}` : `Tiket ${t.code} selesai`, t.subject, 'help', t.updated_at));
    if (['admin', 'developer'].includes(roleOf(user))) {
      const { data: act } = await sb.from('support_tickets').select('id').in('status', ['open', 'in_progress']);
      if (act && act.length) push('tk-admin', 'warn', `${act.length} tiket bantuan menunggu`, 'Balas saat Anda online.', 'tickets');
    }
  } catch { /* tabel belum ada */ }
  try {
    const { announcementsFor } = await import('./ops.js');
    const dismissed = new Set(await getSetting(sb, 'ann_dismiss:' + user.id, []).then(v => (Array.isArray(v) ? v : []).map(String), () => []));
    (await announcementsFor(sb, user)).filter(an => !dismissed.has(String(an.id))).slice(-5).forEach(an => push('ann-' + an.id, 'info', an.title, an.body, 'overview', an.at));
    if (['admin', 'developer'].includes(roleOf(user))) {
      const { data: risky } = await sb.from('audit_log').select('id').in('action', ['perms_set', 'payment_method_selected', 'flag_set', 'rollout_set', 'qris_deleted', 'maintenance_set']).gte('created_at', new Date(Date.now() - 864e5).toISOString()).limit(20);
      if (risky && risky.length) push('risky', 'warn', `${risky.length} tindakan sensitif (24 jam)`, 'Periksa Log Audit.', 'audit');
    }
    const pf = await getSetting(sb, 'prefs:' + user.id, {});
    if (pf.bell === false) list.length = 0;
    else if (pf.types) { const keep = list.filter(n => !((String(n.id).startsWith('tk-') && pf.types.ticket === false) || (String(n.id).startsWith('ann-') && pf.types.announce === false) || (!String(n.id).startsWith('tk-') && !String(n.id).startsWith('ann-') && pf.types.license === false && ['services', 'rewards'].includes(n.view)))); list.length = 0; list.push(...keep); }
  } catch { /* abaikan */ }
  const rank = { danger: 0, warn: 1, ok: 2, info: 3 };
  list.sort((a, b) => rank[a.level] - rank[b.level] || String(b.at).localeCompare(String(a.at)));
  return { status: 200, body: { success: true, notifications: list.slice(0, 40) } };
}

/* ================= REFERRAL ================= */
const REF_DEF = { enabled: true, days: 3, max_uses: 20, new_days: 14, require_unpaid: true };
export async function refCfg(sb) {
  const c = await getSetting(sb, 'referral', {});
  return { enabled: c.enabled !== false, days: Math.min(30, Math.max(1, Number(c.days) || REF_DEF.days)), max_uses: Math.min(500, Math.max(1, Number(c.max_uses) || REF_DEF.max_uses)),
    new_days: c.new_days === 0 ? 0 : Math.min(3650, Math.max(0, Number(c.new_days ?? REF_DEF.new_days))), require_unpaid: c.require_unpaid !== false };
}
const tblMiss = (e) => e && (tableMissing(e) || e.code === '42P01');
async function ensureRefCode(sb, userId) {
  const { data: ex, error } = await sb.from('referrals').select('code').eq('user_id', String(userId)).maybeSingle();
  if (error && tblMiss(error)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Fitur referral belum diaktifkan (jalankan migrasi).');
  if (ex) return ex.code;
  for (let i = 0; i < 6; i++) {
    const code = 'MS' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
    const { error: ie } = await sb.from('referrals').insert({ user_id: String(userId), code });
    if (!ie) return code;
    if (tblMiss(ie)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Tabel referrals belum ada (jalankan migrasi 20261212_features.sql).');
    if (ie.code && !['23505'].includes(ie.code)) console.warn('referral insert:', ie.code, ie.message);
    const { data: again } = await sb.from('referrals').select('code').eq('user_id', String(userId)).maybeSingle();
    if (again) return again.code;
  }
  throw new ApiError(500, 'DB_ERROR', 'Gagal membuat kode referral.');
}
async function referralCredits(sb, userId) {
  const uid = String(userId);
  const [{ data: asRef }, { data: asReferee }] = await Promise.all([
    sb.from('referral_uses').select('id').eq('referrer_id', uid).eq('referrer_claimed', false),
    sb.from('referral_uses').select('id').eq('referee_id', uid).eq('referee_claimed', false)]);
  const a = (asRef || []).length, b = (asReferee || []).length;
  return { referrer: a, referee: b, total: a + b };
}
export async function referralInfo(req, body, sb, auth) {
  await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const cfg = await refCfg(sb);
  if (!cfg.enabled) return { status: 200, body: { success: true, enabled: false, message: 'Program referral sedang dinonaktifkan.' } };
  const code = await ensureRefCode(sb, auth.sub);
  const uid = String(auth.sub);
  const [u1, u2] = await Promise.all([
    sb.from('referral_uses').select('id,created_at').eq('referrer_id', uid).order('created_at', { ascending: false }),
    sb.from('referral_uses').select('code,created_at').eq('referee_id', uid).maybeSingle()]);
  if (u1.error && tblMiss(u1.error)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Tabel referral_uses belum ada (jalankan migrasi 20261212_features.sql).');
  const credits = await referralCredits(sb, uid), mine = u2.data;
  return { status: 200, body: { success: true, enabled: true, code, bonus_days: cfg.days, max_uses: cfg.max_uses, uses: (u1.data || []).length, credits: credits.total,
    credit_days: credits.total * cfg.days, redeemed: mine ? { code: mine.code, at: mine.created_at } : null,
    rules: { new_days: cfg.new_days, require_unpaid: cfg.require_unpaid } } };
}
export async function referralRedeem(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const cfg = await refCfg(sb);
  if (!cfg.enabled) throw new ApiError(403, 'DISABLED', 'Program referral sedang dinonaktifkan.');
  const code = cleanStr(body.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^MS[A-Z0-9]{6}$/.test(code)) throw new ApiError(400, 'VALIDATION', 'Format kode referral tidak valid.');
  const { data: owner, error } = await sb.from('referrals').select('user_id').eq('code', code).maybeSingle();
  if (error && tblMiss(error)) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Fitur referral belum diaktifkan.');
  if (!owner) throw new ApiError(404, 'NOT_FOUND', 'Kode referral tidak ditemukan.');
  if (String(owner.user_id) === String(user.id)) throw new ApiError(400, 'SELF_REFERRAL', 'Tidak dapat memakai kode sendiri.');
  const created = user.created_at ? new Date(user.created_at).getTime() : 0;
  if (cfg.new_days > 0 && created && Date.now() - created > cfg.new_days * 864e5) throw new ApiError(403, 'NOT_NEW', `Kode referral hanya untuk akun baru (maks ${cfg.new_days} hari sejak daftar).`);
  const { data: prior } = await sb.from('referral_uses').select('id').eq('referee_id', String(user.id)).maybeSingle();
  if (prior) throw new ApiError(409, 'ALREADY_USED', 'Anda sudah pernah memakai kode referral.');
  const owned = await ownedDevices(sb, user.id);
  if (cfg.require_unpaid && owned.length) { const { data: paid } = await sb.from('transactions').select('id').in('device_id', owned).limit(1); if (paid && paid.length) throw new ApiError(403, 'NOT_NEW', 'Kode referral hanya untuk pengguna yang belum pernah membayar.'); }
  const { data: cnt } = await sb.from('referral_uses').select('id').eq('referrer_id', String(owner.user_id));
  if ((cnt || []).length >= cfg.max_uses) throw new ApiError(409, 'LIMIT', 'Kode ini sudah mencapai batas pemakaian.');
  const { error: ie } = await sb.from('referral_uses').insert({ code, referrer_id: String(owner.user_id), referee_id: String(user.id), referrer_claimed: false, referee_claimed: false });
  if (ie) throw new ApiError(409, 'ALREADY_USED', 'Kode referral tidak dapat dipakai.');
  await auditLog(sb, req, user, 'referral_redeemed', code, {});
  return { status: 200, body: { success: true, message: `Kode diterima. Anda dan pemilik kode mendapat bonus +${cfg.days} hari.` } };
}
export async function referralClaim(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const dev = normDev(body.device_id), uid = String(user.id), cfg = await refCfg(sb);
  const owned = await ownedDevices(sb, user.id);
  if (!dev || !owned.includes(dev)) throw new ApiError(403, 'NOT_OWNER', 'Pilih perangkat milik akun Anda.');
  const [a, b] = await Promise.all([
    sb.from('referral_uses').update({ referrer_claimed: true }).eq('referrer_id', uid).eq('referrer_claimed', false).select('id'),
    sb.from('referral_uses').update({ referee_claimed: true }).eq('referee_id', uid).eq('referee_claimed', false).select('id')]);
  const n = ((a.data || []).length) + ((b.data || []).length);
  if (!n) throw new ApiError(409, 'NO_CREDIT', 'Tidak ada bonus referral untuk diklaim.');
  let exp;
  try { exp = await extendLicense(sb, dev, n * cfg.days); }
  catch (e) {
    await sb.from('referral_uses').update({ referrer_claimed: false }).eq('referrer_id', uid).in('id', (a.data || []).map((x) => x.id));
    await sb.from('referral_uses').update({ referee_claimed: false }).eq('referee_id', uid).in('id', (b.data || []).map((x) => x.id));
    throw e;
  }
  await auditLog(sb, req, user, 'referral_claimed', dev, { credits: n, days: n * cfg.days, exp });
  return { status: 200, body: { success: true, days: n * cfg.days, exp_date: exp, message: `+${n * cfg.days} hari ditambahkan ke ${dev}.` } };
}

/* ================= BACKUP BERVERSI ================= */
async function canAccessDevice(sb, user, dev, view = false) {
  if (roleOf(user) === 'developer') return true;
  if (view && roleOf(user) === 'admin') return true; /* admin: lihat saja */
  return (await ownedDevices(sb, user.id)).includes(normDev(dev));
}
export async function backupVersions(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const dev = normDev(body.device_id);
  if (!dev || !(await canAccessDevice(sb, user, dev, true))) throw new ApiError(403, 'NOT_OWNER', 'Device ID bukan milik akun ini.');
  const { data, error } = await sb.from('backup_versions').select('id,created_at,size_bytes,kpm_count,label').eq('device_id', dev).order('created_at', { ascending: false }).limit(10);
  if (error && !tblMiss(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat versi backup.');
  return { status: 200, body: { success: true, versions: data || [] } };
}
async function loadVersion(sb, user, id, view = false) {
  const { data: v } = await sb.from('backup_versions').select('*').eq('id', id).maybeSingle();
  if (!v) throw new ApiError(404, 'NOT_FOUND', 'Versi backup tidak ditemukan.');
  if (!(await canAccessDevice(sb, user, v.device_id, view))) throw new ApiError(403, 'NOT_OWNER', 'Akses ditolak.');
  return v;
}
export async function backupVersionGet(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const v = await loadVersion(sb, user, body.id, true);
  if (roleOf(user) !== 'developer' && !(await ownedDevices(sb, user.id)).includes(normDev(v.device_id))) await auditLog(sb, req, user, 'view_backup', v.device_id, { version_id: v.id });
  return { status: 200, body: { success: true, version: { id: v.id, device_id: v.device_id, created_at: v.created_at, label: v.label, backup_data: v.backup_data } } };
}
export async function backupRestore(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const v = await loadVersion(sb, user, body.id);
  const { error } = await sb.from('backups').upsert({ device_id: v.device_id, backup_data: v.backup_data, updated_at: new Date().toISOString() }, { onConflict: 'device_id' });
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal memulihkan versi backup.');
  await auditLog(sb, req, user, 'backup_restored', v.device_id, { version_id: v.id });
  return { status: 200, body: { success: true, message: 'Versi dipulihkan sebagai backup aktif. Gunakan "Pulihkan dari Cloud" di userscript.' } };
}
export async function backupVersionLabel(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const v = await loadVersion(sb, user, body.id);
  const label = cleanStr(body.label, 40);
  const { error } = await sb.from('backup_versions').update({ label: label || null }).eq('id', v.id);
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan label.');
  return { status: 200, body: { success: true, label } };
}
export async function backupVersionDelete(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const v = await loadVersion(sb, user, body.id);
  await sb.from('backup_versions').delete().eq('id', v.id);
  return { status: 200, body: { success: true, message: 'Versi dihapus.' } };
}

/* ================= ADMIN: MIGRASI DEVICE ================= */
export async function adminTransferDevice(req, body, sb, auth) {
  const admin = await requireRole(sb, auth, ['admin', 'developer']);
  const src = normDev(body.source), dst = normDev(body.target);
  if (!src || !dst || src === dst) throw new ApiError(400, 'VALIDATION', 'Device ID asal dan tujuan wajib diisi dan harus berbeda.');
  const { data: sl } = await sb.from('licenses').select('*').eq('device_id', src).maybeSingle();
  if (!sl) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device ID asal tidak ditemukan.');
  const { data: dl } = await sb.from('licenses').select('*').eq('device_id', dst).maybeSingle();
  if (dl && String(dl.status).toLowerCase() === 'revoked') throw new ApiError(403, 'REVOKED', 'Device ID tujuan diblokir.');
  if (dl && dl.user_id && sl.user_id && String(dl.user_id) !== String(sl.user_id)) throw new ApiError(409, 'DEVICE_OWNED', 'Device ID tujuan milik akun lain.');
  const nonce = crypto.randomBytes(3).toString('hex').toUpperCase();
  const patch = { exp_date: sl.exp_date, status: sl.status, sppg_name: sl.sppg_name || null, user_id: sl.user_id || dl?.user_id || null,
    license_key: `${sl.exp_date || ''}|${dst}|Migrasi|MINDSTUDIO2026|${nonce}` };
  const w = dl ? await sb.from('licenses').update(patch).eq('device_id', dst)
               : await sb.from('licenses').insert({ device_id: dst, client_name: sl.client_name || 'Migrasi', ...patch });
  if (w.error) throw new ApiError(500, 'DB_ERROR', 'Gagal memindahkan lisensi.');
  await sb.from('licenses').update({ status: 'inactive', license_key: null }).eq('device_id', src);
  // backup cloud
  const { data: sb1 } = await sb.from('backups').select('backup_data,updated_at').eq('device_id', src).maybeSingle();
  if (sb1) { await sb.from('backups').upsert({ device_id: dst, backup_data: sb1.backup_data, updated_at: new Date().toISOString() }, { onConflict: 'device_id' }); await sb.from('backups').delete().eq('device_id', src); }
  await sb.from('backup_versions').update({ device_id: dst }).eq('device_id', src);
  // tautan akun
  if (patch.user_id) {
    const { data: u } = await sb.from('user_accounts').select('*').eq('id', patch.user_id).maybeSingle();
    if (u) {
      const ids = (Array.isArray(u.device_ids) ? u.device_ids : []).map(normDev).filter((x) => x && x !== src);
      if (!ids.includes(dst)) ids.push(dst);
      const up = {}; if ('device_ids' in u) up.device_ids = ids; if ('device_id' in u) up.device_id = ids[0] || null;
      await sb.from('user_accounts').update(up).eq('id', u.id);
    }
    await sb.from('user_devices').update({ device_id: dst }).eq('user_id', String(patch.user_id)).eq('device_id', src);
  }
  await auditLog(sb, req, admin, 'device_transferred', `${src} → ${dst}`, { exp: sl.exp_date, backup: !!sb1 });
  return { status: 200, body: { success: true, message: `Lisensi, SPPG, dan backup dipindahkan ke ${dst}.`, exp_date: sl.exp_date } };
}

/* ================= AI: memori, umpan balik, log tindakan ================= */
export async function aiMemoryGet(req, body, sb, auth) {
  const { data, error } = await sb.from('ai_memory').select('items,updated_at').eq('user_id', String(auth.sub)).maybeSingle();
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat memori AI.');
  return { status: 200, body: { success: true, items: Array.isArray(data?.items) ? data.items : [] } };
}
export async function aiMemorySet(req, body, sb, auth) {
  const items = (Array.isArray(body.items) ? body.items : []).map((x) => cleanStr(x, 200)).filter(Boolean).slice(0, 30);
  const { error } = await sb.from('ai_memory').upsert({ user_id: String(auth.sub), items, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan memori AI. Pastikan migrasi sudah dijalankan.');
  return { status: 200, body: { success: true, items } };
}
export async function aiFeedback(req, body, sb, auth) {
  const rating = Number(body.rating) > 0 ? 1 : -1;
  const { error } = await sb.from('ai_feedback').insert({ user_id: String(auth.sub), rating, scope: cleanStr(body.scope, 20), question: cleanStr(body.question, 300), answer: cleanStr(body.answer, 600), note: cleanStr(body.note, 200) });
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan umpan balik.');
  return { status: 200, body: { success: true } };
}
export async function aiStats(req, body, sb, auth) {
  await requireRole(sb, auth, ['admin', 'developer']);
  const { data, error } = await sb.from('ai_feedback').select('rating,scope,question,answer,note,created_at').order('created_at', { ascending: false }).limit(300);
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat statistik AI.');
  const L = data || [], up = L.filter((x) => x.rating > 0).length;
  return { status: 200, body: { success: true, total: L.length, positif: up, negatif: L.length - up, jawaban_buruk: L.filter((x) => x.rating < 0).slice(0, 15) } };
}
const AI_ACTIONS = ['autopilot_run', 'autopilot_action', 'ai_proposal_applied', 'ai_proposal_rejected'];
export async function aiLog(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const act = cleanStr(body.event, 40);
  if (!AI_ACTIONS.includes(act)) throw new ApiError(400, 'VALIDATION', 'Jenis log AI tidak dikenal.');
  await auditLog(sb, req, user, 'ai:' + act, cleanStr(body.target, 120), { ringkas: cleanStr(body.detail, 300) });
  return { status: 200, body: { success: true } };
}


/* ================= AUTOPILOT SERVER (cron) ================= */
export async function autopilotScan(sb) {
  const today = todayWIB(), items = [];
  const add = (level, kind, title, detail) => items.push({ level, kind, title, detail });
  const [{ data: lics }, { data: qp }] = await Promise.all([
    sb.from('licenses').select('device_id,status,exp_date,sppg_name').limit(5000),
    sb.from('qris_payments').select('ref,device_id,amount,status,expires_at').eq('status', 'pending').limit(200)
  ]);
  (lics || []).forEach((l) => {
    if (!l.exp_date || String(l.exp_date).startsWith('2099')) return;
    const left = Math.ceil((new Date(String(l.exp_date).slice(0, 10) + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 86400000);
    const nm = l.sppg_name || l.device_id, st = String(l.status || '').toLowerCase();
    if (st === 'active' && left >= 0 && left <= 7) add(left <= 2 ? 'danger' : 'warn', 'reminder', `${nm} berakhir ${left === 0 ? 'hari ini' : left + ' hari lagi'}`, l.device_id);
    else if (st === 'active' && left < 0 && left >= -14) add('info', 'winback', `${nm} berakhir ${-left} hari lalu`, l.device_id);
    else if (st === 'inactive' && left >= 0) add('warn', 'activate', `Masa aktif berlaku tetapi nonaktif: ${nm}`, l.device_id);
  });
  const pend = (qp || []).filter((q) => new Date(q.expires_at) > new Date()), exp = (qp || []).length - pend.length;
  if (pend.length) add('warn', 'qris', `${pend.length} QRIS menunggu konfirmasi`, 'Cocokkan dengan mutasi.');
  if (exp) add('info', 'qris_expired', `${exp} QRIS kedaluwarsa belum ditutup`, 'Tutup lewat Autopilot.');
  const counts = { total: items.length, danger: items.filter((i) => i.level === 'danger').length, warn: items.filter((i) => i.level === 'warn').length, info: items.filter((i) => i.level === 'info').length };
  const summary = items.length ? `${counts.danger} mendesak, ${counts.warn} perlu perhatian, ${counts.info} info. Buka Autopilot untuk menindaklanjuti.` : 'Semua beres.';
  const { error } = await sb.from('autopilot_reports').insert({ summary, findings: items.slice(0, 60), counts });
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal menyimpan laporan autopilot.');
  if (!error) { const { data: old } = await sb.from('autopilot_reports').select('id').order('created_at', { ascending: false }).range(30, 80); if (old && old.length) await sb.from('autopilot_reports').delete().in('id', old.map((o) => o.id)); }
  await auditLog(sb, null, 'cron', 'ai:autopilot_run', 'cron', { ringkas: summary });
  return { counts, summary, items };
}
export async function autopilotLatest(req, body, sb, auth) {
  await requireRole(sb, auth, ['admin', 'developer']);
  const { data, error } = await sb.from('autopilot_reports').select('id,created_at,summary,findings,counts').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat laporan autopilot.');
  return { status: 200, body: { success: true, report: data || null } };
}
export async function aiUsageStats(req, body, sb, auth) {
  await requireRole(sb, auth, ['admin', 'developer']);
  const today = todayWIB(), since = addDays(today, -6);
  const { data, error } = await sb.from('ai_usage').select('user_id,day,n').gte('day', since).limit(5000);
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat pemakaian AI.');
  const L = data || [], by = {}, perDay = {};
  L.forEach((r) => { by[r.user_id] = (by[r.user_id] || 0) + r.n; perDay[r.day] = (perDay[r.day] || 0) + r.n; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const names = {};
  if (top.length) { const { data: u } = await sb.from('user_accounts').select('id,username').in('id', top.map((t) => t[0])); (u || []).forEach((x) => { names[String(x.id)] = x.username; }); }
  return { status: 200, body: { success: true, hari_ini: perDay[today] || 0, tujuh_hari: L.reduce((a, r) => a + r.n, 0), per_hari: perDay, teratas: top.map(([id, n]) => ({ pengguna: names[id] || id.slice(0, 8), n })) } };
}

/* ===== Email admin: pembayaran QRIS cadangan (statis) yang menunggu verifikasi ===== */
const payMailTo = () => process.env.PAYMENT_NOTIFY_EMAIL || process.env.SUPPORT_EMAIL || 'support@minduniverse.id';
const rupiah = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const wibStr = iso => new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WIB';
export async function notifyPendingQris(p) {
  const { sendMail } = await import('./mail.js');
  await sendMail({
    to: payMailTo(),
    subject: `[Pembayaran pending] ${rupiah(p.amount)} — ${p.device_id} (${p.ref})`,
    text: `Pembayaran QRIS cadangan menunggu verifikasi mutasi.\n\nRef: ${p.ref}\nMetode: ${p.label}\nDevice ID: ${p.device_id}\nPaket: ${p.paket_hari} hari\nNominal (harus persis): ${rupiah(p.amount)}\nBerlaku sampai: ${wibStr(p.expires_at)}\n\nCocokkan dengan mutasi lalu konfirmasi di Portal > Pembayaran QRIS: https://www.minduniverse.id/admin/qris`
  });
}
/* Ringkasan harian semua pembayaran pending yang belum kedaluwarsa (dipanggil cron). */
export async function pendingQrisDigest(sb) {
  const { data } = await sb.from('qris_payments').select('ref,device_id,paket_hari,amount,expires_at,created_at').eq('status', 'pending')
    .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: true }).limit(100);
  if (!data || !data.length) return { sent: false, count: 0 };
  const { sendMail } = await import('./mail.js');
  await sendMail({
    to: payMailTo(),
    subject: `[Ringkasan] ${data.length} pembayaran QRIS pending`,
    text: data.map(x => `• ${x.ref} — ${x.device_id} — ${x.paket_hari} hari — ${rupiah(x.amount)} (berlaku s/d ${wibStr(x.expires_at)})`).join('\n') + '\n\nKonfirmasi di Portal > Pembayaran QRIS.'
  });
  return { sent: true, count: data.length };
}
