// Pengalihan shortlink: /s/<kode> → /api/go?code=<kode> (lihat vercel.json). Selalu 302 agar klik tercatat.
import crypto from 'node:crypto';
import { getSupabaseAdmin, clientIp } from './_lib/core.js';
import { parseUA, refererHost } from './_lib/shortlinks.js';

const page = (res, code, title, msg) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); return res.status(code).send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;background:#f1f0fe;color:#171739;margin:0"><div style="text-align:center;padding:24px"><h1 style="margin:0 0 8px">${title}</h1><p style="color:#6a6e94">${msg}</p><a href="https://www.minduniverse.id/" style="color:#5a5cf0;font-weight:700">Ke beranda</a></div>`); };

export default async function handler(req, res) {
  const code = String((req.query && req.query.code) || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  if (!code) return page(res, 404, 'Link tidak ditemukan', 'Periksa kembali alamat yang Anda buka.');
  let sb;
  try { sb = getSupabaseAdmin(); } catch { return page(res, 503, 'Layanan sedang sibuk', 'Coba lagi sebentar lagi.'); }
  try {
    const { data: l } = await sb.from('short_links').select('*').eq('code', code).maybeSingle();
    if (!l || !l.active) return page(res, 404, 'Link tidak ditemukan', 'Link ini tidak ada atau sudah dinonaktifkan.');
    if (l.expires_at && Date.parse(l.expires_at) < Date.now()) return page(res, 410, 'Link kedaluwarsa', 'Masa berlaku link ini sudah berakhir.');
    const ua = String(req.headers['user-agent'] || ''), p = parseUA(ua);
    try {
      await sb.from('link_clicks').insert({
        code, at: new Date().toISOString(), referer: refererHost(req.headers.referer || req.headers.referrer), country: String(req.headers['x-vercel-ip-country'] || '').slice(0, 2) || null,
        device: p.device, browser: p.browser, os: p.os, is_bot: p.bot,
        ip_hash: crypto.createHash('sha256').update(clientIp(req) + '|' + (process.env.JWT_SECRET || 'ms')).digest('hex').slice(0, 16)
      });
      if (!p.bot) await sb.from('short_links').update({ clicks: (l.clicks || 0) + 1 }).eq('code', code);
    } catch (e) { console.warn('go click:', e.message); }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Location', l.target_url);
    return res.status(302).end();
  } catch (e) {
    console.error('go:', e.message);
    return page(res, 503, 'Layanan sedang sibuk', 'Coba lagi sebentar lagi.');
  }
}
