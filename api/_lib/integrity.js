/**
 * Integritas userscript & kebijakan klien.
 *  - Hash SHA-256 badan skrip (dinormalisasi) dibandingkan dengan rilis resmi (release_hashes).
 *  - Versi minimum yang ditetapkan developer. Klien lama yang tidak melaporkan versi dianggap "legacy".
 *  - Hold perangkat: permanen untuk ketidakcocokan hash berulang; dihitung ulang untuk versi usang.
 * Migrasi: supabase/migrations/20261216_integrity.sql
 */
import crypto from 'node:crypto';
import { ApiError, cleanStr, clientIp } from './core.js';
import { requireRole, auditLog, getSetting, setSetting } from './features.js';
import { sendMail } from './mail.js';

const ok = body => ({ status: 200, body: { success: true, ...body } });
const staff = ['admin', 'developer'];
const normDev = v => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
const SCRIPT_URL = 'https://minduniverse.id/files/sipgn-autofill.user.js';
export const DEFAULT_POLICY = { min_version: '0.0.0', legacy: 'allow', integrity: 'log', tolerance: 3, message: '', exempt_devices: [], update_url: 'https://www.minduniverse.id/' };

/* Normalisasi HARUS identik dengan fungsi di userscript. */
export function normalizeBody(src) {
  let s = String(src || '').replace(/\r\n?/g, '\n');
  s = s.replace(/\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\s*/, '');
  return s.split('\n').map(l => l.replace(/\s+$/, '')).join('\n').trim();
}
export const hashBody = src => crypto.createHash('sha256').update(normalizeBody(src), 'utf8').digest('hex');
export function semverCmp(a, b) {
  const p = v => String(v || '0').replace(/^v/i, '').split('-')[0].split('.').map(x => parseInt(x, 10) || 0);
  const A = p(a), B = p(b);
  for (let i = 0; i < 3; i++) { if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0) ? 1 : -1; }
  return 0;
}
const validVer = v => /^\d{1,3}\.\d{1,3}(\.\d{1,4})?$/.test(String(v || '').trim());

export async function getPolicy(sb) {
  const p = await getSetting(sb, 'client_policy', {});
  return { ...DEFAULT_POLICY, ...(p || {}) };
}
const hdr = (req, k) => String((req.headers && req.headers[k]) || '').trim();

/**
 * Evaluasi sebuah permintaan dari userscript.
 * ctx: { deviceId, role, kind: 'userscript'|'check' }  → { blocked, reason, message, ... }
 */
export async function evaluateClient(sb, req, ctx) {
  const policy = await getPolicy(sb);
  const dev = normDev(ctx.deviceId);
  const ver = cleanStr(hdr(req, 'x-ms-version'), 20), hash = /^[a-f0-9]{64}$/.test(hdr(req, 'x-ms-hash')) ? hdr(req, 'x-ms-hash') : '';
  const legacy = !ver;
  const isStaff = staff.includes(String(ctx.role || '').toLowerCase());
  const exemptList = (policy.exempt_devices || []).map(normDev);
  let row = null;
  if (dev) { try { const { data } = await sb.from('client_versions').select('*').eq('device_id', dev).maybeSingle(); row = data || null; } catch { row = null; } }
  const exempt = isStaff || exemptList.includes(dev) || !!(row && row.exempt);
  const out = { blocked: false, reason: null, version: ver || null, legacy, policy };
  const msgDefault = `Versi userscript Anda sudah tidak didukung. Perbarui ke versi terbaru dari ${policy.update_url}`;

  let hashOk = null, mismatch = row ? row.mismatch_count || 0 : 0, hold = !!(row && row.hold), holdReason = row && row.hold_reason, holdAt = row && row.hold_at;
  if (hash && policy.integrity !== 'off') {
    let official = false;
    try { const { data } = await sb.from('release_hashes').select('status').eq('hash', hash).maybeSingle(); official = !!(data && (data.status === 'official' || (data.status === 'beta' && exempt))); } catch { /* tabel belum ada: jangan blokir */ official = true; }
    hashOk = official;
    if (official) { mismatch = 0; if (hold && /^integritas/.test(holdReason || '')) { hold = false; holdReason = null; holdAt = null; } }
    else { mismatch += 1; if (policy.integrity === 'hold' && !exempt && mismatch >= Number(policy.tolerance || 3)) { if (!hold) { hold = true; holdReason = 'integritas: hash skrip tidak cocok rilis resmi'; holdAt = new Date().toISOString(); notifyHold(dev, ver, hash).catch(() => {}); } } }
  }
  if (!exempt) {
    if (hold) { out.blocked = true; out.reason = holdReason && /^integritas/.test(holdReason) ? 'tamper' : 'hold'; out.message = out.reason === 'tamper' ? 'Lisensi di-hold karena skrip terdeteksi tidak sesuai rilis resmi. Pasang ulang dari situs resmi atau ajukan banding lewat Pusat Bantuan.' : (holdReason || 'Lisensi di-hold oleh admin.'); }
    else if (ver && semverCmp(ver, policy.min_version) < 0) { out.blocked = true; out.reason = 'outdated'; out.message = policy.message || msgDefault; }
    else if (legacy && ctx.kind === 'userscript' && policy.legacy === 'hold') { out.blocked = true; out.reason = 'outdated'; out.message = policy.message || msgDefault; }
  }
  out.hash_ok = hashOk; out.exempt = exempt;
  if (dev) {
    const rec = { device_id: dev, version: ver || null, hash: hash || null, hash_ok: hashOk, mismatch_count: mismatch, hold, hold_reason: holdReason || null, hold_at: holdAt || null, legacy, ua: cleanStr(hdr(req, 'user-agent'), 200), ip: clientIp(req), last_seen: new Date().toISOString() };
    if (!row) rec.first_seen = rec.last_seen;
    try { await sb.from('client_versions').upsert(rec, { onConflict: 'device_id' }); } catch { /* migrasi belum jalan */ }
  }
  return out;
}
async function notifyHold(dev, ver, hash) {
  await sendMail({ to: process.env.PAYMENT_NOTIFY_EMAIL || process.env.SUPPORT_EMAIL || 'support@minduniverse.id', subject: `[Integritas] Lisensi di-hold: ${dev}`, text: `Device ${dev} (versi ${ver || 'tidak melapor'}) di-hold karena hash skrip tidak cocok rilis resmi.\nHash: ${hash}\nTinjau/lepas hold: https://www.minduniverse.id/admin/integrity` });
}
/* Tanggapan 'hold' yang dipahami semua versi userscript (status=hold → modal "Sesi Dihentikan"). */
export const holdBody = (g, extra = {}) => ({ status: 'hold', valid: false, success: false, code: g.reason === 'outdated' ? 'CLIENT_OUTDATED' : 'CLIENT_HOLD', hold_reason: g.reason, message: g.message, msg: g.message, update_url: g.policy.update_url, ...extra });

/* ---------- Aksi publik ---------- */
export async function clientCheck(req, body, sb) {
  const g = await evaluateClient(sb, req, { deviceId: body.device_id, role: '', kind: 'userscript' });
  return ok({ blocked: g.blocked, reason: g.reason, message: g.message || null, hash_ok: g.hash_ok, exempt: g.exempt });
}

/* ---------- Developer/admin ---------- */
export async function policyGet(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  return ok({ policy: await getPolicy(sb) });
}
export async function policySet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const cur = await getPolicy(sb), v = { ...cur };
  if (body.min_version !== undefined) { if (!validVer(body.min_version)) throw new ApiError(400, 'VALIDATION', 'Format versi harus seperti 3.0 atau 3.10.0.'); v.min_version = String(body.min_version).trim(); }
  if (body.legacy !== undefined) { if (!['allow', 'hold'].includes(body.legacy)) throw new ApiError(400, 'VALIDATION', 'Kebijakan legacy: allow atau hold.'); v.legacy = body.legacy; }
  if (body.integrity !== undefined) { if (!['off', 'log', 'hold'].includes(body.integrity)) throw new ApiError(400, 'VALIDATION', 'Mode integritas: off, log, atau hold.'); v.integrity = body.integrity; }
  if (body.tolerance !== undefined) v.tolerance = Math.min(20, Math.max(1, Math.round(Number(body.tolerance) || 3)));
  if (body.message !== undefined) v.message = cleanStr(body.message, 300) || '';
  if (body.update_url !== undefined) { const u = cleanStr(body.update_url, 200); if (u && !/^https:\/\//.test(u)) throw new ApiError(400, 'VALIDATION', 'URL pembaruan harus https.'); v.update_url = u || DEFAULT_POLICY.update_url; }
  if (Array.isArray(body.exempt_devices)) v.exempt_devices = [...new Set(body.exempt_devices.map(normDev).filter(Boolean))].slice(0, 50);
  await setSetting(sb, 'client_policy', v, me.username);
  await auditLog(sb, req, me, 'client_policy_set', 'policy', { min: v.min_version, legacy: v.legacy, integrity: v.integrity });
  return ok({ policy: v });
}
export async function integrityList(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const filter = cleanStr(body.filter, 12);
  let q = sb.from('client_versions').select('*').order('last_seen', { ascending: false }).limit(300);
  if (filter === 'hold') q = q.eq('hold', true); else if (filter === 'mismatch') q = q.gt('mismatch_count', 0);
  const [{ data: rows, error }, { data: hashes }] = await Promise.all([q, sb.from('release_hashes').select('*').order('created_at', { ascending: false }).limit(40)]);
  if (error) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261216_integrity.sql.');
  const L = rows || [], dist = {};
  for (const r of L) { const k = r.version || 'tidak melapor'; dist[k] = (dist[k] || 0) + 1; }
  return ok({ clients: L, versions: dist, hashes: hashes || [], total: L.length, holds: L.filter(x => x.hold).length });
}
export async function releaseRegister(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  let src = typeof body.source === 'string' && body.source.length > 1000 ? body.source : null;
  if (!src) {
    let r; try { r = await fetch(SCRIPT_URL + '?_=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } }); } catch { throw new ApiError(502, 'FETCH_FAILED', 'Gagal mengunduh userscript resmi.'); }
    if (!r.ok) throw new ApiError(502, 'FETCH_FAILED', `Unduh userscript resmi gagal (${r.status}).`);
    src = await r.text();
  }
  const m = src.match(/@version\s+([0-9][0-9.]*)/);
  if (!m) throw new ApiError(400, 'VALIDATION', 'Header @version tidak ditemukan.');
  const hash = hashBody(src), status = ['official', 'beta'].includes(body.status) ? body.status : 'official';
  const { error } = await sb.from('release_hashes').upsert({ hash, version: m[1], status, note: cleanStr(body.note, 120) || null }, { onConflict: 'hash' });
  if (error) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261216_integrity.sql.');
  await auditLog(sb, req, me, 'release_register', m[1], { hash: hash.slice(0, 12), status });
  return ok({ version: m[1], hash, status, message: `Rilis v${m[1]} terdaftar (${status}).` });
}
export async function releaseStatus(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const hash = String(body.hash || '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hash) || !['official', 'beta', 'revoked'].includes(body.status)) throw new ApiError(400, 'VALIDATION', 'Hash/status tidak valid.');
  await sb.from('release_hashes').update({ status: body.status }).eq('hash', hash);
  await auditLog(sb, req, me, 'release_status', hash.slice(0, 12), { status: body.status });
  return ok({ message: 'Status rilis diperbarui.' });
}
export async function holdSet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff);
  const dev = normDev(body.device_id);
  if (!dev) throw new ApiError(400, 'VALIDATION', 'Device ID wajib.');
  const on = body.hold === true;
  const rec = { device_id: dev, hold: on, hold_reason: on ? (cleanStr(body.reason, 200) || 'Di-hold oleh admin.') : null, hold_at: on ? new Date().toISOString() : null, last_seen: new Date().toISOString() };
  if (!on) rec.mismatch_count = 0;
  if (body.exempt !== undefined) rec.exempt = body.exempt === true;
  const { error } = await sb.from('client_versions').upsert(rec, { onConflict: 'device_id' });
  if (error) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261216_integrity.sql.');
  await auditLog(sb, req, me, on ? 'client_hold' : 'client_unhold', dev, { reason: rec.hold_reason });
  return ok({ message: on ? 'Perangkat di-hold.' : 'Hold dilepas.' });
}

/* Dipanggil cron harian: daftarkan rilis resmi terbaru dari situs agar hash selalu terkini. */
export async function autoRegisterRelease(sb) {
  try {
    const r = await fetch(SCRIPT_URL + '?_=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } });
    if (!r.ok) return { ok: false };
    const src = await r.text(), m = src.match(/@version\s+([0-9][0-9.]*)/);
    if (!m) return { ok: false };
    const hash = hashBody(src);
    const { data } = await sb.from('release_hashes').select('status').eq('hash', hash).maybeSingle();
    if (data) return { ok: true, version: m[1], existing: true };
    await sb.from('release_hashes').upsert({ hash, version: m[1], status: 'official', note: 'otomatis (cron)' }, { onConflict: 'hash' });
    return { ok: true, version: m[1] };
  } catch { return { ok: false }; }
}
