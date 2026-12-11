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
  const patch = { exp_date: exp, status: 'active', license_key: `${exp}|${deviceId}|AutoPayment|MINDSTUDIO2026|${nonce}` };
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
export async function qrisCreate(req, body, sb) {
  const staticQris = process.env.QRIS_STATIC;
  if (!staticQris) throw new ApiError(503, 'QRIS_NOT_CONFIGURED', 'QRIS cadangan belum diaktifkan oleh admin.');
  const dev = normDev(body.device_id);
  const days = Number(body.paket_hari);
  if (!dev || !Number.isFinite(days) || days < 1) throw new ApiError(400, 'VALIDATION', 'Device ID dan paket wajib diisi.');
  const { data: lic } = await sb.from('licenses').select('device_id,status').eq('device_id', dev).maybeSingle();
  if (!lic) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device ID tidak ditemukan.');
  if (String(lic.status).toLowerCase() === 'revoked') throw new ApiError(403, 'REVOKED', 'Device ID diblokir.');
  const { data: pend } = await sb.from('qris_payments').select('id').eq('device_id', dev).eq('status', 'pending')
    .gt('expires_at', new Date().toISOString());
  if ((pend || []).length >= 3) throw new ApiError(429, 'TOO_MANY_PENDING', 'Masih ada pembayaran QRIS yang menunggu. Selesaikan atau tunggu kedaluwarsa.');
  const base = await priceFor(sb, days);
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
  const { error } = await sb.from('qris_payments').insert({ ref, device_id: dev, paket_hari: days, base_amount: base, amount, payload, status: 'pending', expires_at: expires });
  if (error) throw new ApiError(500, 'DB_ERROR', 'Gagal membuat pembayaran.');
  return { status: 200, body: { success: true, ref, amount, base_amount: base, payload, expires_at: expires, manual_verification: true,
    message: 'Bayar sesuai nominal persis. Aktivasi diproses setelah admin memverifikasi mutasi.' } };
}
export async function qrisStatus(req, body, sb) {
  const ref = cleanStr(body.ref, 20);
  const { data } = await sb.from('qris_payments').select('ref,status,amount,paket_hari,expires_at').eq('ref', ref).maybeSingle();
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Referensi tidak ditemukan.');
  const expired = data.status === 'pending' && new Date(data.expires_at) < new Date();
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
  const today = todayWIB(), d7 = addDays(today, 7), since14 = addDays(today, -13);
  const [{ data: lics }, { data: trx }, { data: users }, { data: trials }, { data: qp }] = await Promise.all([
    sb.from('licenses').select('device_id,status,exp_date,sppg_name').limit(5000),
    sb.from('transactions').select('device_id,amount,paket_hari,created_at,status').gte('created_at', since14 + 'T00:00:00').limit(5000),
    sb.from('user_accounts').select('id,created_at').gte('created_at', since14 + 'T00:00:00').limit(5000),
    sb.from('trials').select('device_id,started_at').limit(5000),
    sb.from('qris_payments').select('ref').eq('status', 'pending').gt('expires_at', new Date().toISOString())
  ]);
  const L = lics || [], T = (trx || []).filter(t => !t.status || t.status === 'success');
  const days = []; for (let i = 13; i >= 0; i--) days.push(addDays(today, -i));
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
    revenue_today: rev[today] || 0, revenue_7d: sum(revArr.slice(-7)), revenue_14d: sum(revArr),
    new_users_14d: sum(Object.values(nu)), trials_total: trialDevs.length, trials_converted: converted,
    qris_pending: (qp || []).length, paid_devices_14d: paidDevs.size },
    chart: { days, revenue: revArr, new_users: days.map(d => nu[d]) }, expiring } };
}
export async function adminAudit(req, body, sb, auth) {
  await requireRole(sb, auth, ['admin', 'developer']);
  let q = sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(Math.min(300, Number(body.limit) || 100));
  const f = cleanStr(body.q, 60).replace(/[%,()]/g, '');
  if (f) q = q.or(`action.ilike.%${f}%,actor.ilike.%${f}%,target.ilike.%${f}%`);
  const { data, error } = await q;
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat log audit.');
  return { status: 200, body: { success: true, logs: data || [] } };
}
export async function adminQrisList(req, body, sb, auth) {
  await requireRole(sb, auth, ['admin', 'developer']);
  const { data, error } = await sb.from('qris_payments').select('ref,device_id,paket_hari,amount,status,created_at,expires_at').order('created_at', { ascending: false }).limit(100);
  if (error && !tableMissing(error)) throw new ApiError(500, 'DB_ERROR', 'Gagal memuat data QRIS.');
  return { status: 200, body: { success: true, payments: data || [] } };
}
export async function adminQrisConfirm(req, body, sb, auth) {
  const admin = await requireRole(sb, auth, ['admin', 'developer']);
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
