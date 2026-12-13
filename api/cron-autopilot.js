// Dijalankan Vercel Cron (lihat vercel.json). Wajib set env CRON_SECRET; Vercel mengirim "Authorization: Bearer <CRON_SECRET>".
import { getSupabaseAdmin } from './_lib/core.js';
import { autopilotScan } from './_lib/features.js';

export default async function handler(req, res) {
  const secret = (process.env.CRON_SECRET || '').trim();
  const got = String(req.headers?.authorization || '');
  if (!secret || got !== 'Bearer ' + secret) return res.status(401).json({ success: false, error: 'Tidak diizinkan.' });
  try {
    const r = await autopilotScan(getSupabaseAdmin());
    return res.status(200).json({ success: true, summary: r.summary, counts: r.counts });
  } catch (e) {
    console.error('cron-autopilot:', e.message);
    return res.status(500).json({ success: false, error: 'Pemindaian gagal.' });
  }
}
