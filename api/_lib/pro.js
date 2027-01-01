/**
 * Fitur lanjutan: kalender porsi bulanan, template jadwal, tautan Telegram, ringkasan mingguan via email/Telegram,
 * pengingat masa aktif, ringkasan admin harian, impersonasi baca-saja, kualitas AI.
 * Tidak butuh migrasi baru (memakai app_settings).
 */
import { ApiError, cleanStr } from './core.js';
import { requireRole, auditLog, getSetting, setSetting, needPerm } from './features.js';
import { weeklyFor } from './ops.js';
import { sendMail, mailLicenseReminder } from './mail.js';

const ok = body => ({ status: 200, body: { success: true, ...body } });
const staff = ['admin', 'developer'];
const todayWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const normDev = v => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
const USER_ROLES = ['user', 'admin', 'developer'];

/* ---------- 11. Kalender pengiriman bulanan ---------- */
export async function calendarMonth(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  const m = /^\d{4}-\d{2}$/.test(String(body.month || '')) ? String(body.month) : todayWIB().slice(0, 7);
  const [Y, M] = m.split('-').map(Number), last = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const from = `${m}-01`, to = `${m}-${String(last).padStart(2, '0')}`;
  const { data: lic } = await sb.from('licenses').select('device_id,sppg_name').eq('user_id', u.id).limit(20);
  const want = normDev(body.device_id), devs = (lic || []).filter(l => !want || normDev(l.device_id) === want);
  const days = {};
  for (const l of devs) {
    const { data: h } = await sb.from('portion_history').select('day,besar,kecil,total_kpm').eq('device_id', normDev(l.device_id)).gte('day', from).lte('day', to);
    for (const x of h || []) {
      const d = (days[x.day] ||= { porsi: 0, kpm: 0 });
      d.porsi += (x.besar || 0) + (x.kecil || 0); d.kpm += x.total_kpm || 0;
    }
  }
  const vals = Object.values(days), total = vals.reduce((s, x) => s + x.porsi, 0);
  return ok({ month: m, days_in_month: last, first_dow: new Date(Date.UTC(Y, M - 1, 1)).getUTCDay(), days, total_porsi: total, hari_terisi: vals.length, rata_rata: vals.length ? Math.round(total / vals.length) : 0, puncak: vals.reduce((a, x) => Math.max(a, x.porsi), 0), devices: (lic || []).map(l => ({ device_id: l.device_id, sppg_name: l.sppg_name || '' })) });
}

/* ---------- 14. Template jadwal (disimpan di server, dipakai lintas perangkat) ---------- */
export async function templatesList(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  return ok({ templates: await getSetting(sb, 'tpl:' + u.id, []) });
}
export async function templateSave(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  const name = cleanStr(body.name, 60);
  if (!name) throw new ApiError(400, 'VALIDATION', 'Nama template wajib diisi.');
  const items = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
  if (JSON.stringify(items).length > 60000) throw new ApiError(400, 'VALIDATION', 'Template terlalu besar.');
  const list = await getSetting(sb, 'tpl:' + u.id, []);
  const id = cleanStr(body.id, 20) || Math.random().toString(36).slice(2, 10);
  const row = { id, name, items, note: cleanStr(body.note, 200), updated_at: new Date().toISOString() };
  const i = list.findIndex(x => x.id === id);
  if (i >= 0) list[i] = row; else { if (list.length >= 20) throw new ApiError(400, 'LIMIT', 'Maksimal 20 template.'); list.push(row); }
  await setSetting(sb, 'tpl:' + u.id, list, u.username);
  return ok({ template: row, templates: list });
}
export async function templateDelete(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  const list = (await getSetting(sb, 'tpl:' + u.id, [])).filter(x => x.id !== cleanStr(body.id, 20));
  await setSetting(sb, 'tpl:' + u.id, list, u.username);
  return ok({ templates: list });
}

/* ---------- 15. Telegram ---------- */
export async function sendTelegram(chatId, text) {
  const tok = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!tok || !chatId) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: String(text).slice(0, 3800) }) });
    return r.ok;
  } catch { return false; }
}
export async function telegramGet(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  const t = await getSetting(sb, 'tg:' + u.id, null);
  return ok({ available: !!(process.env.TELEGRAM_BOT_TOKEN || '').trim(), linked: !!(t && t.chat_id), chat_hint: t && t.chat_id ? String(t.chat_id).replace(/.(?=.{3})/g, '•') : null });
}
export async function telegramLink(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  if (!(process.env.TELEGRAM_BOT_TOKEN || '').trim()) throw new ApiError(503, 'NOT_CONFIGURED', 'Telegram belum dikonfigurasi developer (TELEGRAM_BOT_TOKEN).');
  const chat = String(body.chat_id || '').trim();
  if (!/^-?\d{5,20}$/.test(chat)) throw new ApiError(400, 'VALIDATION', 'Chat ID harus berupa angka.');
  if (!(await sendTelegram(chat, '✅ MindHUB terhubung. Pengingat & ringkasan mingguan akan dikirim ke sini.'))) throw new ApiError(400, 'TELEGRAM_FAILED', 'Pesan uji gagal. Kirim /start ke bot terlebih dahulu lalu coba lagi.');
  await setSetting(sb, 'tg:' + u.id, { chat_id: chat }, u.username);
  return ok({ message: 'Telegram terhubung.' });
}
export async function telegramUnlink(req, body, sb, auth) {
  const u = await requireRole(sb, auth, USER_ROLES);
  await setSetting(sb, 'tg:' + u.id, {}, u.username);
  return ok({ message: 'Telegram diputus.' });
}

/* ---------- 16. Ringkasan mingguan & pengingat masa aktif (dipanggil cron harian) ---------- */
const fmt = n => Number(n || 0).toLocaleString('id-ID');
function weeklyText(name, devices) {
  return `Halo ${name}, ringkasan 7 hari terakhir:\n\n` + (devices.length ? devices.map(d => `• ${d.sppg_name || d.device_id}: ${fmt(d.this_week.porsi)} porsi, ${d.this_week.hari} hari terisi` + (d.days_left !== null && d.days_left <= 7 && d.days_left >= 0 ? ` — lisensi berakhir ${d.days_left} hari lagi` : '')).join('\n') : 'Belum ada perangkat tertaut.') + '\n\nBuka portal: https://www.minduniverse.id/portal/weekly';
}
export async function userJobs(sb) {
  const out = { weekly: 0, reminders: 0 };
  const monday = new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Jakarta', weekday: 'short' }) === 'Mon';
  const { data: rows } = await sb.from('app_settings').select('key,value').like('key', 'prefs:%').limit(1000);
  const { data: tgs } = await sb.from('app_settings').select('key,value').like('key', 'tg:%').limit(1000);
  const tgMap = new Map((tgs || []).map(r => [r.key.slice(3), r.value && r.value.chat_id]));
  const ids = new Set([...(rows || []).filter(r => r.value && r.value.weekly).map(r => r.key.slice(6)), ...tgMap.keys()]);
  for (const id of ids) {
    try {
      const { data: u } = await sb.from('user_accounts').select('id,username,email,role').eq('id', id).maybeSingle();
      if (!u) continue;
      const pr = (rows || []).find(r => r.key === 'prefs:' + id)?.value || {};
      const devices = await weeklyFor(sb, u.id);
      const chat = tgMap.get(id);
      if (monday && pr.weekly) {
        const text = weeklyText(u.username, devices);
        if (u.email && pr.email !== false) await sendMail({ to: u.email, subject: 'Ringkasan mingguan MindHUB', text }).catch(() => {});
        if (chat) await sendTelegram(chat, text);
        out.weekly++;
      }
      const soon = devices.filter(d => d.days_left !== null && [7, 3, 1, 0].includes(d.days_left) && !String(d.exp_date).startsWith('2099'));
      if (chat && soon.length) { await sendTelegram(chat, soon.map(d => `⏰ Lisensi ${d.sppg_name || d.device_id} berakhir ${d.days_left === 0 ? 'hari ini' : d.days_left + ' hari lagi'}. Perpanjang: https://www.minduniverse.id/payment`).join('\n')); out.reminders++; }
      // Pengingat yang sama juga dikirim lewat email (mengikuti preferensi email pengguna).
      if (u.email && pr.email !== false && soon.length) { await mailLicenseReminder({ to: u.email, username: u.username, items: soon.map(d => ({ name: d.sppg_name || d.device_id, days: d.days_left, exp: d.exp_date ? new Date(d.exp_date).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium' }) : '' })) }).catch(() => {}); out.reminder_mail = (out.reminder_mail || 0) + 1; }
    } catch { /* lanjut pengguna berikutnya */ }
  }
  return out;
}

/* ---------- 33. Ringkasan admin harian ---------- */
export async function adminDailyDigest(sb) {
  const to = process.env.PAYMENT_NOTIFY_EMAIL || process.env.SUPPORT_EMAIL || 'support@minduniverse.id';
  const since = new Date(Date.now() - 864e5).toISOString();
  const [tk, er, qp] = await Promise.all([
    sb.from('support_tickets').select('code,subject,priority,created_at,status').in('status', ['open', 'waiting_admin', 'in_progress']).limit(200),
    sb.from('client_errors').select('id', { count: 'exact', head: true }).gte('created_at', since),
    sb.from('qris_payments').select('ref', { count: 'exact', head: true }).eq('status', 'pending').gt('expires_at', new Date().toISOString())
  ]);
  const slaH = { high: 4, tinggi: 4, normal: 24, low: 48, rendah: 48 };
  const late = (tk.data || []).filter(t => (Date.now() - new Date(t.created_at)) / 36e5 > (slaH[t.priority] || 24));
  const errors = er.count || 0, pend = qp.count || 0;
  if (!late.length && errors < 20 && !pend) return { sent: false };
  await sendMail({ to, subject: `[Ringkasan harian] ${late.length} tiket lewat SLA, ${errors} galat, ${pend} pembayaran pending`, text: `Tiket lewat SLA (${late.length}):\n${late.slice(0, 15).map(t => `• ${t.code} — ${t.subject}`).join('\n') || '-'}\n\nGalat klien 24 jam: ${errors}\nPembayaran QRIS pending: ${pend}\n\nPortal: https://www.minduniverse.id/admin/health` });
  return { sent: true, late: late.length, errors, pend };
}

/* ---------- 35. Impersonasi baca-saja (admin melihat akun pengguna, tanpa bisa mengubah) ---------- */
export async function adminViewAs(req, body, sb, auth) {
  const me = await requireRole(sb, auth, staff); await needPerm(sb, me, 'users');
  const username = cleanStr(body.username, 40);
  const { data: u } = username ? await sb.from('user_accounts').select('id,username,email,role,created_at').eq('username', username).maybeSingle() : { data: null };
  if (!u) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (u.role === 'developer' && me.role !== 'developer') throw new ApiError(403, 'FORBIDDEN', 'Tidak diizinkan.');
  await auditLog(sb, req, me, 'view_as', u.username, {});
  const [lic, tk, weekly] = await Promise.all([
    sb.from('licenses').select('device_id,status,exp_date,sppg_name').eq('user_id', u.id).limit(20),
    sb.from('support_tickets').select('code,subject,status,created_at').eq('user_id', String(u.id)).order('created_at', { ascending: false }).limit(10),
    weeklyFor(sb, u.id)
  ]);
  return ok({ readonly: true, user: u, licenses: lic.data || [], tickets: tk.data || [], weekly: weekly });
}

/* ---------- 31. Kualitas & pemakaian AI ---------- */
export async function adminAiQuality(req, body, sb, auth) {
  await requireRole(sb, auth, staff);
  const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const [{ data: use }, { data: fb }] = await Promise.all([
    sb.from('ai_usage').select('user_id,day,n').gte('day', since).limit(5000),
    sb.from('ai_feedback').select('rating,scope,created_at').gte('created_at', since + 'T00:00:00Z').limit(2000)
  ]);
  const perDay = {}, users = new Set();
  for (const x of use || []) { perDay[x.day] = (perDay[x.day] || 0) + x.n; users.add(x.user_id); }
  const f = fb || [], up = f.filter(x => x.rating > 0).length;
  return ok({ per_day: Object.entries(perDay).sort().map(([day, n]) => ({ day, n })), total_requests: Object.values(perDay).reduce((a, b) => a + b, 0), active_users: users.size, feedback: { total: f.length, positif: up, negatif: f.length - up, skor: f.length ? Math.round(up / f.length * 100) : null } });
}
