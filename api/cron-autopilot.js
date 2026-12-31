// Dijalankan Vercel Cron (lihat vercel.json). Wajib set env CRON_SECRET; Vercel mengirim "Authorization: Bearer <CRON_SECRET>".
import { getSupabaseAdmin } from './_lib/core.js';
import { autopilotScan, pendingQrisDigest } from './_lib/features.js';
import { autoRegisterRelease } from './_lib/integrity.js';
import { userJobs, adminDailyDigest } from './_lib/pro.js';
import { autoPostScan } from './_lib/forum.js';

export default async function handler(req, res) {
  const secret = (process.env.CRON_SECRET || '').trim();
  const got = String(req.headers?.authorization || '');
  if (!secret || got !== 'Bearer ' + secret) return res.status(401).json({ success: false, error: 'Tidak diizinkan.' });
  try {
    const r = await autopilotScan(getSupabaseAdmin());
    let digest = null;
    try { digest = await pendingQrisDigest(getSupabaseAdmin()); } catch (e) { console.error('pending-digest:', e.message); }
    let jobs = null, admin = null;
    try { jobs = await userJobs(getSupabaseAdmin()); } catch (e) { console.error('user-jobs:', e.message); }
    try { admin = await adminDailyDigest(getSupabaseAdmin()); } catch (e) { console.error('admin-digest:', e.message); }
    let rel = null;
    try { rel = await autoRegisterRelease(getSupabaseAdmin()); } catch (e) { console.error('release-reg:', e.message); }
    let autopost = null;
    try { autopost = await autoPostScan(getSupabaseAdmin()); } catch (e) { console.error('forum-autopost:', e.message); }
    return res.status(200).json({ success: true, autopost, release: rel, summary: r.summary, counts: r.counts, pending_digest: digest, user_jobs: jobs, admin_digest: admin });
  } catch (e) {
    console.error('cron-autopilot:', e.message);
    return res.status(500).json({ success: false, error: 'Pemindaian gagal.' });
  }
}
