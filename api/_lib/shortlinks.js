/**
 * Shortlink: minduniverse.id/s/<kode>. Hanya developer yang dapat membuat/mengubah.
 * Kode: 4 karakter acak (a-z0-9) atau kustom 2–32 karakter (a-z0-9_-), selalu huruf kecil.
 * Migrasi: supabase/migrations/20261217_shortlinks.sql
 */
import crypto from 'node:crypto';
import { ApiError, cleanStr } from './core.js';
import { requireRole, auditLog } from './features.js';

const ok = body => ({ status: 200, body: { success: true, ...body } });
const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
const RESERVED = new Set(['login', 'portal', 'user', 'api', 'admin', 'staff', 'payment', 'autofill', 'menu', 'wedding', 'concert', 'brewcraft', 'backup', 'assets', 'files', 's', 'index', 'robots', 'sitemap']);
export const randomCode = (n = 4) => Array.from(crypto.randomBytes(n), b => ALPHA[b % ALPHA.length]).join('');

export function cleanTarget(u) {
  const s = String(u || '').trim();
  if (s.length < 8 || s.length > 2000) throw new ApiError(400, 'VALIDATION', 'URL tujuan tidak valid.');
  let x; try { x = new URL(s); } catch { throw new ApiError(400, 'VALIDATION', 'URL tujuan tidak valid.'); }
  if (!['http:', 'https:'].includes(x.protocol)) throw new ApiError(400, 'VALIDATION', 'URL harus diawali http:// atau https://.');
  if (/^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0)/i.test(x.hostname)) throw new ApiError(400, 'VALIDATION', 'Alamat lokal tidak diizinkan.');
  return x.toString();
}
const migErr = () => new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261217_shortlinks.sql.');

export async function linkCreate(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const target = cleanTarget(body.url);
  const title = cleanStr(body.title, 80) || null;
  let expires = null;
  if (body.expires_at) { const t = Date.parse(body.expires_at); if (isNaN(t) || t < Date.now()) throw new ApiError(400, 'VALIDATION', 'Waktu kedaluwarsa harus di masa depan.'); expires = new Date(t).toISOString(); }
  const custom = cleanStr(body.code, 40).toLowerCase();
  let code = custom;
  if (custom) {
    if (!/^[a-z0-9][a-z0-9_-]{1,31}$/.test(custom)) throw new ApiError(400, 'VALIDATION', 'Kode kustom 2–32 karakter: huruf, angka, - atau _.');
    if (RESERVED.has(custom)) throw new ApiError(400, 'VALIDATION', 'Kode ini dicadangkan sistem.');
    const { data: ex, error } = await sb.from('short_links').select('code').eq('code', custom).maybeSingle();
    if (error) throw migErr();
    if (ex) throw new ApiError(409, 'CODE_TAKEN', 'Kode sudah dipakai.');
  } else {
    for (let i = 0; i < 12; i++) {
      const c = randomCode(i < 8 ? 4 : 5);
      if (RESERVED.has(c)) continue;
      const { data: ex, error } = await sb.from('short_links').select('code').eq('code', c).maybeSingle();
      if (error) throw migErr();
      if (!ex) { code = c; break; }
    }
    if (!code) throw new ApiError(500, 'CODE_FAILED', 'Gagal membuat kode unik. Coba lagi.');
  }
  const { error } = await sb.from('short_links').insert({ code, target_url: target, title, owner_id: String(me.id), expires_at: expires, active: true, clicks: 0 });
  if (error) throw error.code === '23505' ? new ApiError(409, 'CODE_TAKEN', 'Kode sudah dipakai.') : migErr();
  await auditLog(sb, req, me, 'link_create', code, { target });
  return ok({ code, short_url: 'https://www.minduniverse.id/s/' + code, message: 'Shortlink dibuat.' });
}
export async function linkList(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  const { data, error } = await sb.from('short_links').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw migErr();
  return ok({ links: data || [] });
}
export async function linkUpdate(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const code = cleanStr(body.code, 40).toLowerCase();
  const patch = {};
  if (body.url !== undefined) patch.target_url = cleanTarget(body.url);
  if (body.title !== undefined) patch.title = cleanStr(body.title, 80) || null;
  if (body.active !== undefined) patch.active = body.active === true;
  if (body.expires_at !== undefined) patch.expires_at = body.expires_at ? new Date(body.expires_at).toISOString() : null;
  if (!code || !Object.keys(patch).length) throw new ApiError(400, 'VALIDATION', 'Tidak ada perubahan.');
  const { data: ex } = await sb.from('short_links').select('code').eq('code', code).maybeSingle();
  if (!ex) throw new ApiError(404, 'NOT_FOUND', 'Shortlink tidak ditemukan.');
  await sb.from('short_links').update(patch).eq('code', code);
  await auditLog(sb, req, me, 'link_update', code, patch);
  return ok({ message: 'Shortlink diperbarui.' });
}
export async function linkDelete(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const code = cleanStr(body.code, 40).toLowerCase();
  await sb.from('short_links').delete().eq('code', code);
  await sb.from('link_clicks').delete().eq('code', code);
  await auditLog(sb, req, me, 'link_delete', code);
  return ok({ message: 'Shortlink dihapus.' });
}

/* ---- statistik ---- */
const top = (arr, n = 8) => { const m = {}; for (const k of arr) m[k] = (m[k] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, n]) => ({ name, n })); };
export async function linkStats(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  const code = cleanStr(body.code, 40).toLowerCase();
  const { data: link } = await sb.from('short_links').select('*').eq('code', code).maybeSingle();
  if (!link) throw new ApiError(404, 'NOT_FOUND', 'Shortlink tidak ditemukan.');
  const days = Math.min(90, Math.max(1, Math.round(Number(body.days) || 30)));
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const { data } = await sb.from('link_clicks').select('*').eq('code', code).gte('at', since).order('at', { ascending: false }).limit(5000);
  const all = data || [], rows = all.filter(r => !r.is_bot);
  const wib = d => new Date(new Date(d).getTime() + 7 * 36e5).toISOString().slice(0, 10);
  const series = {};
  for (let i = days - 1; i >= 0; i--) series[wib(Date.now() - i * 864e5)] = 0;
  for (const r of rows) { const k = wib(r.at); if (k in series) series[k]++; }
  const today = wib(Date.now());
  return ok({
    link, days, total: rows.length, unique: new Set(rows.map(r => r.ip_hash).filter(Boolean)).size, bots: all.length - rows.length,
    today: rows.filter(r => wib(r.at) === today).length,
    series: Object.entries(series).map(([day, n]) => ({ day, n })),
    referers: top(rows.map(r => r.referer || 'Langsung')), countries: top(rows.map(r => r.country || '?')),
    devices: top(rows.map(r => r.device || '?')), browsers: top(rows.map(r => r.browser || '?')), os: top(rows.map(r => r.os || '?')),
    recent: rows.slice(0, 15).map(r => ({ at: r.at, referer: r.referer, country: r.country, device: r.device, browser: r.browser }))
  });
}

/* ---- util pengalihan (dipakai api/go.js) ---- */
export function parseUA(ua = '') {
  const bot = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|curl|wget|headless|lighthouse/i.test(ua);
  const device = /ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|android|iphone/i.test(ua) ? 'Ponsel' : 'Desktop';
  const browser = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Lainnya';
  const os = /android/i.test(ua) ? 'Android' : /iphone|ipad|ios/i.test(ua) ? 'iOS' : /windows/i.test(ua) ? 'Windows' : /mac os/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Lainnya';
  return { bot, device, browser, os };
}
export function refererHost(r) { try { return r ? new URL(r).hostname.replace(/^www\./, '') : null; } catch { return null; } }
