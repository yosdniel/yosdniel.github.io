/**
 * Pusat Bantuan: tiket dukungan. Migrasi: supabase/migrations/20261214_support.sql
 * Alur status: open -> in_progress -> waiting_user -> resolved -> closed (admin/pengguna bisa menutup; pengguna bisa membuka ulang).
 */
import { ApiError, cleanStr } from './core.js';
import { requireRole, auditLog, getSetting, needPerm, flagOn } from './features.js';
import { sendMail } from './mail.js';

const SUPPORT_EMAIL = () => process.env.SUPPORT_EMAIL || 'support@minduniverse.id';
const STATUS = ['open', 'in_progress', 'waiting_user', 'resolved', 'closed'];
const CATS = ['umum', 'lisensi', 'pembayaran', 'userscript', 'akun', 'backup', 'saran'];
const PRIOS = ['rendah', 'normal', 'tinggi'];
const isStaff = (u) => ['admin', 'developer'].includes(String(u?.role || '').toLowerCase());
const miss = (e) => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));
const dbErr = (e) => { if (miss(e)) return new ApiError(503, 'MIGRATION_REQUIRED', 'Fitur tiket belum aktif: jalankan migrasi 20261214_support.sql.'); return new ApiError(500, 'DB_ERROR', 'Gagal memproses tiket.'); };
const newCode = () => 'TKT-' + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).toUpperCase().slice(2, 5);
const notify = (p) => { sendMail(p).catch((e) => console.warn('support mail:', e.message)); };
const notifyUser = async (sb, t, p) => { try { const pr = await getSetting(sb, 'prefs:' + t.user_id, {}); if (pr.email === false || (pr.types && pr.types.ticket === false)) return; } catch { /* kirim */ } if (t.email) notify({ ...p, to: t.email }); };
const SLA_H = { tinggi: 4, normal: 24, rendah: 48 };
export const slaOf = (t) => {
  if (!['open', 'in_progress'].includes(t.status) || t.first_response_at) return { state: 'ok' };
  const due = new Date(t.created_at).getTime() + (SLA_H[t.priority] || 24) * 3600e3, left = due - Date.now();
  return { state: left < 0 ? 'breach' : left < 2 * 3600e3 ? 'warn' : 'ok', due_at: new Date(due).toISOString() };
};
const pub = (t) => ({ assigned_to: t.assigned_to, merged_into: t.merged_into, id: t.id, code: t.code, subject: t.subject, category: t.category, priority: t.priority, status: t.status, username: t.username, device_id: t.device_id, created_at: t.created_at, updated_at: t.updated_at, first_response_at: t.first_response_at, closed_at: t.closed_at, rating: t.rating });

async function adminOnline(sb) {
  try {
    const { data } = await sb.from('support_presence').select('last_seen').gte('last_seen', new Date(Date.now() - 5 * 60e3).toISOString()).limit(1);
    return !!(data && data.length);
  } catch { return false; }
}
async function loadTicket(sb, user, id) {
  const { data: t, error } = await sb.from('support_tickets').select('*').eq('id', Number(id)).maybeSingle();
  if (error) throw dbErr(error);
  if (!t || (!isStaff(user) && String(t.user_id) !== String(user.id))) throw new ApiError(404, 'NOT_FOUND', 'Tiket tidak ditemukan.');
  return t;
}
async function addMsg(sb, t, user, role, body, internal = false) {
  const { error } = await sb.from('support_messages').insert({ ticket_id: t.id, author_id: String(user?.id || ''), author_name: role === 'system' ? 'Sistem' : (user?.username || ''), author_role: role, body: cleanStr(body, 4000), internal });
  if (error) throw dbErr(error);
}
const touch = (sb, id, patch) => sb.from('support_tickets').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);

export async function supportStatus(req, body, sb, auth) {
  await requireRole(sb, auth, ['user', 'admin', 'developer']);
  return { status: 200, body: { success: true, admin_online: await adminOnline(sb), email: SUPPORT_EMAIL(), sla: 'Balasan diberikan saat admin online (umumnya 1x24 jam kerja).' } };
}
export async function ticketCreate(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  if (!(await flagOn(sb, 'tickets', String(user.id)))) throw new ApiError(503, 'DISABLED', 'Tiket bantuan sedang dinonaktifkan sementara. Silakan email support@minduniverse.id.');
  const subject = cleanStr(body.subject, 120), msg = cleanStr(body.message, 4000);
  if (subject.length < 4) throw new ApiError(400, 'VALIDATION', 'Judul tiket minimal 4 karakter.');
  if (msg.length < 10) throw new ApiError(400, 'VALIDATION', 'Jelaskan masalah minimal 10 karakter.');
  const { count } = await sb.from('support_tickets').select('id', { count: 'exact', head: true }).eq('user_id', String(user.id)).in('status', ['open', 'in_progress', 'waiting_user']);
  if ((count || 0) >= 5) throw new ApiError(429, 'TOO_MANY_TICKETS', 'Anda punya 5 tiket aktif. Tunggu respons atau tutup tiket yang sudah selesai.');
  const category = CATS.includes(body.category) ? body.category : 'umum', priority = PRIOS.includes(body.priority) ? body.priority : 'normal';
  const row = { code: newCode(), user_id: String(user.id), username: user.username, email: user.email || null, category, priority, subject, device_id: cleanStr(body.device_id, 40) || null };
  const ins = await sb.from('support_tickets').insert(row).select('*').single();
  if (ins.error) throw dbErr(ins.error);
  let t = ins.data;
  if (!t || !t.id) { const re = await sb.from('support_tickets').select('*').eq('code', row.code).maybeSingle(); t = re.data || { ...row, ...(t || {}) }; }
  await addMsg(sb, t, user, 'user', msg);
  await addMsg(sb, t, null, 'system', 'Tiket diterima. Tim kami akan membalas saat admin online. Anda akan diberi tahu lewat notifikasi portal dan email.');
  const online = await adminOnline(sb);
  notify({ to: SUPPORT_EMAIL(), subject: `[${t.code}] ${subject}`, text: `Tiket baru dari @${user.username} (${user.email || '-'})\nKategori: ${category} | Prioritas: ${priority}\nDevice: ${row.device_id || '-'}\n\n${msg}` });
  if (user.email) notify({ to: user.email, subject: `Tiket ${t.code} diterima`, text: `Halo ${user.username},\n\nTiket Anda "${subject}" (${t.code}) sudah kami terima. Kami membalas saat admin online. Pantau di Portal MindHUB > Pusat Bantuan.\n\nMindspace Studio` });
  return { status: 200, body: { success: true, ticket: pub(t), admin_online: online } };
}
export async function ticketList(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const { data, error } = await sb.from('support_tickets').select('*').eq('user_id', String(user.id)).order('updated_at', { ascending: false }).limit(50);
  if (error) { if (miss(error)) return { status: 200, body: { success: true, tickets: [], migration: false } }; throw dbErr(error); }
  return { status: 200, body: { success: true, tickets: (data || []).map(pub) } };
}
export async function ticketGet(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const t = await loadTicket(sb, user, body.id);
  const staff = isStaff(user);
  let q = sb.from('support_messages').select('id,author_name,author_role,body,internal,created_at').eq('ticket_id', t.id).order('created_at', { ascending: true }).limit(300);
  if (!staff) q = q.eq('internal', false);
  const { data: msgs, error } = await q;
  if (error) throw dbErr(error);
  return { status: 200, body: { success: true, ticket: { ...pub(t), email: staff ? t.email : undefined }, messages: msgs || [], admin_online: await adminOnline(sb) } };
}
export async function ticketReply(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const t = await loadTicket(sb, user, body.id), staff = isStaff(user) && String(t.user_id) !== String(user.id);
  if (staff) await needPerm(sb, user, 'tickets');
  const msg = cleanStr(body.message, 4000);
  if (msg.length < 2) throw new ApiError(400, 'VALIDATION', 'Pesan terlalu pendek.');
  if (t.status === 'closed') throw new ApiError(409, 'CLOSED', 'Tiket sudah ditutup. Buka ulang tiket untuk membalas.');
  const internal = staff && body.internal === true;
  await addMsg(sb, t, user, staff ? 'admin' : 'user', msg, internal);
  const patch = {};
  if (staff && !internal) {
    patch.status = STATUS.includes(body.status) && body.status !== 'closed' ? body.status : 'waiting_user';
    if (!t.first_response_at) patch.first_response_at = new Date().toISOString();
    if (!t.assigned_to) patch.assigned_to = user.username;
    await notifyUser(sb, t, { subject: `Balasan tiket ${t.code}: ${t.subject}`, text: `Halo ${t.username},\n\nAdmin membalas tiket Anda:\n\n${msg}\n\nBuka Portal MindHUB > Pusat Bantuan untuk membalas.\n\nMindspace Studio` });
  } else if (!staff) {
    patch.status = t.status === 'waiting_user' || t.status === 'resolved' ? 'open' : t.status;
    notify({ to: SUPPORT_EMAIL(), subject: `[${t.code}] Balasan pengguna`, text: `@${t.username}:\n\n${msg}` });
  }
  if (Object.keys(patch).length) await touch(sb, t.id, patch); else await touch(sb, t.id, {});
  if (staff) await auditLog(sb, req, user, 'ticket_reply', t.code, { internal });
  return { status: 200, body: { success: true } };
}
export async function ticketSetStatus(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const t = await loadTicket(sb, user, body.id), staff = isStaff(user);
  const to = String(body.status || '');
  if (!STATUS.includes(to)) throw new ApiError(400, 'VALIDATION', 'Status tidak valid.');
  if (!staff && !['closed', 'open'].includes(to)) throw new ApiError(403, 'FORBIDDEN', 'Pengguna hanya bisa menutup atau membuka ulang tiket.');
  if (staff) await needPerm(sb, user, 'tickets');
  if (!staff && to === 'open' && t.status !== 'closed' && t.status !== 'resolved') throw new ApiError(409, 'INVALID', 'Tiket masih aktif.');
  if (t.status === to) return { status: 200, body: { success: true } };
  const patch = { status: to, closed_at: to === 'closed' ? new Date().toISOString() : null };
  if (!staff && to === 'closed' && Number(body.rating) >= 1 && Number(body.rating) <= 5) patch.rating = Math.round(Number(body.rating));
  await touch(sb, t.id, patch);
  const label = { open: 'dibuka kembali', in_progress: 'sedang diproses', waiting_user: 'menunggu balasan Anda', resolved: 'ditandai selesai', closed: 'ditutup' }[to];
  await addMsg(sb, t, user, 'system', `Tiket ${label} oleh ${staff ? 'admin' : 'pengguna'} (@${user.username}).`);
  if (staff && ['resolved', 'closed'].includes(to)) await notifyUser(sb, t, { subject: `Tiket ${t.code} ${label}`, text: `Halo ${t.username},\n\nTiket "${t.subject}" ${label}. Jika masalah belum teratasi, buka ulang tiket di Portal MindHUB > Pusat Bantuan.\n\nMindspace Studio` });
  if (staff) await auditLog(sb, req, user, 'ticket_status', t.code, { to });
  return { status: 200, body: { success: true } };
}
export async function adminTicketList(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'tickets');
  let q = sb.from('support_tickets').select('*').order('updated_at', { ascending: false }).limit(200);
  if (body.mine) q = q.eq('assigned_to', me.username);
  if (STATUS.includes(body.status)) q = q.eq('status', body.status);
  else if (body.status === 'active') q = q.in('status', ['open', 'in_progress', 'waiting_user']);
  const { data, error } = await q;
  if (error) { if (miss(error)) return { status: 200, body: { success: true, tickets: [], stats: {}, migration: false } }; throw dbErr(error); }
  const all = data || [], stats = { open: 0, in_progress: 0, waiting_user: 0, resolved: 0, closed: 0 };
  all.forEach((t) => { stats[t.status] = (stats[t.status] || 0) + 1; });
  const fr = all.filter((t) => t.first_response_at).map((t) => new Date(t.first_response_at) - new Date(t.created_at));
  const rated = all.filter((t) => t.rating);
  return { status: 200, body: { success: true, tickets: all.map((t) => ({ ...pub(t), email: t.email, assigned_to: t.assigned_to, sla: slaOf(t) })), stats, sla_breach: all.filter((t) => slaOf(t).state === 'breach').length, avg_first_response_min: fr.length ? Math.round(fr.reduce((a, b) => a + b, 0) / fr.length / 60000) : null, avg_rating: rated.length ? +(rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(1) : null } };
}
export async function adminSupportPing(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['admin', 'developer']);
  const { error } = await sb.from('support_presence').upsert({ admin_id: String(user.id), last_seen: new Date().toISOString() }, { onConflict: 'admin_id' });
  if (error && !miss(error)) throw dbErr(error);
  return { status: 200, body: { success: true } };
}

export async function ticketAssign(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'tickets');
  const t = await loadTicket(sb, me, body.id);
  const to = cleanStr(body.to, 60) || null;
  if (to) { const { data: a } = await sb.from('user_accounts').select('username,role').eq('username', to).maybeSingle(); if (!a || !isStaff(a)) throw new ApiError(404, 'NOT_FOUND', 'Admin tidak ditemukan.'); }
  await touch(sb, t.id, { assigned_to: to });
  await addMsg(sb, t, me, 'system', to ? `Tiket ditugaskan ke @${to} oleh @${me.username}.` : `Penugasan tiket dihapus oleh @${me.username}.`);
  await auditLog(sb, req, me, 'ticket_assign', t.code, { to });
  return { status: 200, body: { success: true } };
}
export async function ticketMerge(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'tickets');
  const from = await loadTicket(sb, me, body.id), into = await loadTicket(sb, me, body.into);
  if (from.id === into.id) throw new ApiError(400, 'VALIDATION', 'Pilih tiket tujuan yang berbeda.');
  if (String(from.user_id) !== String(into.user_id)) throw new ApiError(409, 'DIFFERENT_USER', 'Hanya tiket dari pengguna yang sama yang bisa digabung.');
  await sb.from('support_messages').update({ ticket_id: into.id }).eq('ticket_id', from.id);
  await touch(sb, from.id, { status: 'closed', closed_at: new Date().toISOString(), merged_into: into.id });
  await touch(sb, into.id, {});
  await addMsg(sb, into, me, 'system', `Tiket ${from.code} digabungkan ke tiket ini oleh @${me.username}.`);
  await auditLog(sb, req, me, 'ticket_merge', from.code, { into: into.code });
  return { status: 200, body: { success: true, into: into.id } };
}
export async function cannedList(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']);
  const { data, error } = await sb.from('canned_replies').select('id,title,body').order('title').limit(100);
  if (error && !miss(error)) throw dbErr(error);
  return { status: 200, body: { success: true, replies: data || [] } };
}
export async function cannedSave(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'tickets');
  const title = cleanStr(body.title, 60), text = cleanStr(body.body, 2000);
  if (title.length < 2 || text.length < 2) throw new ApiError(400, 'VALIDATION', 'Judul dan isi wajib diisi.');
  if (body.id) { const { error } = await sb.from('canned_replies').update({ title, body: text }).eq('id', Number(body.id)); if (error) throw dbErr(error); }
  else { const { error } = await sb.from('canned_replies').insert({ title, body: text, created_by: me.username }); if (error) throw dbErr(error); }
  return { status: 200, body: { success: true } };
}
export async function cannedDelete(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['admin', 'developer']); await needPerm(sb, me, 'tickets');
  await sb.from('canned_replies').delete().eq('id', Number(body.id));
  return { status: 200, body: { success: true } };
}
