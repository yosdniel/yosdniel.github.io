/**
 * Forum MindHUB (gaya Flarum). Akun = akun MindHUB. Migrasi: 20261229_forum.sql
 * Izin: developer = semua; admin & grup "moderator" = moderasi; semua anggota = grup "member".
 */
import { autoFlag } from './forum-triage.js';
import { indexPost, semanticPosts, backfill, embedText, matchPosts } from './forum-embed.js';
import { triage } from './forum-triage.js';
import { sanitizeAI } from './forum-ai.js';
import { ApiError, cleanStr, authenticate, clientIp, enforceLimit, recordAttempt } from './core.js';
import { getSetting, setSetting, auditLog } from './features.js';
import { forumBadgesFor, forumBadgeActions } from './forum-badges.js';
import { AI_NAME, AI_UID, AI_PROFILE, askAI, blocksOf, detectMode, confidenceOf } from './forum-ai.js';

const ok = body => ({ status: 200, body: { success: true, ...body } });
const migErr = () => new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261229_forum.sql di Supabase.');
const PAGE = 20, POSTS_PER = 20;
export const ALL_PERMS = {
  'discussion.start': 'Memulai diskusi', 'discussion.reply': 'Membalas diskusi', 'post.like': 'Menyukai post', 'post.react': 'Memberi reaksi',
  'post.edit_own': 'Mengedit/menghapus post sendiri', 'post.flag': 'Melaporkan post', 'poll.vote': 'Memberi suara polling',
  'discussion.moderate': 'Moderasi diskusi (sticky, kunci, sembunyikan, pindah tag)', 'post.approve': 'Menyetujui post', 'flag.view': 'Melihat & menangani laporan',
  'user.suspend': 'Menangguhkan (suspend) pengguna', 'discussion.skip_approval': 'Posting tanpa persetujuan'
};
export const EMOJI = ['👍', '❤️', '😂', '😮', '😢', '🎉'];
const DEFAULTS = { post_rate_per_min: 6, ai_daily_limit: 30, ai_auto_post: 'off', title: 'Forum MindHUB', description: 'Tempat berdiskusi, bertanya, dan berbagi.', welcome_title: 'Selamat datang di Forum MindHUB', welcome_text: 'Diskusikan fitur, minta bantuan, dan berbagi tips bersama komunitas.', approve_first_posts: 0, post_cooldown_sec: 5, view_requires_login: false, reactions: true, polls: true, edit_window_min: 0, blocked_words: '', slow_tags: '' };
const settings = async sb => ({ ...DEFAULTS, ...(await getSetting(sb, 'forum_settings', {}) || {}) });
const roleOf = u => String(u?.role || 'user').toLowerCase();
const isStaff = u => ['admin', 'developer'].includes(roleOf(u));
const slugify = t => String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'diskusi';
const dbErr = e => { if (!e) return null; const m = String(e.message || ''); return /does not exist|relation|forum_/.test(m) && /relation|does not exist|schema cache/i.test(m) ? migErr() : new ApiError(500, 'DB_ERROR', 'Kesalahan database forum.'); };
const must = r => { if (r.error) throw dbErr(r.error); return r.data; };

async function optUser(req, body, sb) {
  const h = String(req.headers?.authorization || '');
  if (!h.startsWith('Bearer ') && !body?.token) return null;
  try { const a = await authenticate(req, body, sb); const { data } = await sb.from('user_accounts').select('*').eq('id', a.sub).maybeSingle(); return data || null; } catch { return null; }
}
async function reqUser(req, body, sb) {
  const u = await optUser(req, body, sb);
  if (!u) throw new ApiError(401, 'AUTH_REQUIRED', 'Masuk dengan akun MindHUB untuk melakukan ini.');
  return u;
}
async function stateOf(sb, uid) { const { data } = await sb.from('forum_user_state').select('*').eq('user_id', String(uid)).maybeSingle(); return data || null; }
const suspendedNow = st => st?.suspended_until && new Date(st.suspended_until) > new Date();
async function permsOf(sb, u) {
  if (!u) return new Set();
  if (roleOf(u) === 'developer') return new Set(['*']);
  const ids = ['member'];
  if (roleOf(u) === 'admin') ids.push('moderator');
  const { data: ug } = await sb.from('forum_user_groups').select('group_id').eq('user_id', String(u.id));
  (ug || []).forEach(x => ids.push(x.group_id));
  const { data: gs } = await sb.from('forum_groups').select('id,perms').in('id', [...new Set(ids)]);
  const set = new Set();
  (gs || []).forEach(g => (g.perms || []).forEach(p => set.add(p)));
  if (!(gs || []).length) ['discussion.start', 'discussion.reply', 'post.like', 'post.react', 'post.edit_own', 'post.flag', 'poll.vote'].forEach(p => set.add(p));
  return set;
}
const can = (perms, p) => perms.has('*') || perms.has(p);
const isMod = perms => can(perms, 'discussion.moderate');
async function need(req, body, sb, perm, { write = true } = {}) {
  const u = await reqUser(req, body, sb);
  const perms = await permsOf(sb, u);
  if (perm && !can(perms, perm)) throw new ApiError(403, 'FORBIDDEN', 'Anda tidak punya izin untuk tindakan ini.');
  let st = null;
  if (write) { st = await stateOf(sb, u.id); if (suspendedNow(st)) throw new ApiError(403, 'SUSPENDED', `Akun Anda ditangguhkan di forum sampai ${new Date(st.suspended_until).toLocaleDateString('id-ID')}.${st.suspend_reason ? ' Alasan: ' + st.suspend_reason : ''}`); }
  return { u, perms, st };
}
// Foto profil (data URI) ikut di setiap respons. Ada anggaran ukuran agar respons tidak melewati batas server.
const AVATAR_BUDGET = 2.5 * 1024 * 1024;
export async function userMap(sb, names) {
  const list = [...new Set(names.filter(Boolean))];
  if (!list.length) return {};
  const cols = 'id,username,role,verified,created_at';
  let { data, error } = await sb.from('user_accounts').select(cols + ',avatar_url').in('username', list);
  if (error) ({ data } = await sb.from('user_accounts').select(cols).in('username', list)); // kolom avatar_url belum ada
  let used = 0;
  // Kunci `avatar` tidak dikirim bila melewati anggaran, supaya foto yang sudah ada di browser tidak tertimpa.
  const photo = v => { if (!v) return { avatar: null }; used += v.length; return used > AVATAR_BUDGET ? {} : { avatar: v }; };
  const rows = data || [];
  const { data: ug } = await sb.from('forum_user_groups').select('user_id,group_id').in('user_id', rows.map(r => String(r.id)));
  const { data: gs } = await sb.from('forum_groups').select('id,name,color,icon');
  const gm = new Map((gs || []).map(g => [g.id, g]));
  const out = {};
  rows.forEach(r => {
    const groups = (ug || []).filter(x => String(x.user_id) === String(r.id)).map(x => gm.get(x.group_id)).filter(Boolean).map(g => ({ id: g.id, name: g.name, color: g.color, icon: g.icon }));
    if (r.role === 'developer') groups.unshift({ id: 'developer', name: 'Developer', color: '#dc2626', icon: '⚙️' });
    else if (r.role === 'admin') groups.unshift({ id: 'admin', name: 'Admin', color: '#6366f1', icon: '🛡️' });
    out[r.username] = { username: r.username, role: r.role, verified: !!r.verified, joined: r.created_at, groups, ...photo(r.avatar_url) };
  });
  list.forEach(n => { if (String(n).toLowerCase() === AI_NAME && !out[n]) out[n] = { ...AI_PROFILE, username: AI_NAME }; });
  return out;
}
async function notify(sb, rows) {
  let list = rows.filter(r => r && r.user_id);
  if (list.length) {
    try {
      const names = [...new Set(list.map(r => r.from_user).filter(Boolean))];
      const { data: us } = names.length ? await sb.from('user_accounts').select('id,username').in('username', names) : { data: [] };
      const idOf = new Map((us || []).map(x => [x.username, String(x.id)]));
      const { data: bl } = await sb.from('forum_blocks').select('blocker_id,blocked_id').in('blocker_id', [...new Set(list.map(r => String(r.user_id)))]);
      const bset = new Set((bl || []).map(b => b.blocker_id + '>' + b.blocked_id));
      list = list.filter(r => !bset.has(String(r.user_id) + '>' + (idOf.get(r.from_user) || '')));
    } catch { /* tabel forum_blocks belum ada: abaikan */ }
    try {
      const ids = [...new Set(list.map(r => String(r.user_id)))];
      const { data: pr } = await sb.from('forum_user_state').select('user_id,notif_prefs').in('user_id', ids);
      const pm = new Map((pr || []).map(x => [String(x.user_id), x.notif_prefs || {}]));
      list = list.filter(r => pm.get(String(r.user_id))?.[r.type] !== false);
    } catch { /* kolom notif_prefs belum ada: kirim semua */ }
    if (list.length) await sb.from('forum_notifications').insert(list);
  }
}
// Fitur 21: batas laju posting (per pengguna, jendela 60 detik). Admin & developer dikecualikan.
const POST_LIMIT_PER_MIN = 6;
async function rateGuard(sb, u, set) {
  const lim = Number.isFinite(+set?.post_rate_per_min) ? +set.post_rate_per_min : POST_LIMIT_PER_MIN;
  if (lim <= 0 || ['admin', 'developer'].includes(String(u.role || 'user').toLowerCase())) return;
  const since = new Date(Date.now() - 60000).toISOString();
  const { count } = await sb.from('forum_posts').select('id', { count: 'exact', head: true }).eq('user_id', String(u.id)).gte('created_at', since);
  if ((count || 0) >= lim) throw new ApiError(429, 'RATE_LIMITED', 'Terlalu cepat. Tunggu sebentar sebelum memposting lagi.', { retry_after: 60 });
}
// Filter kata & anti-spam duplikat. Moderator dikecualikan oleh pemanggil.
const wordList = set => String(set?.blocked_words || '').split(/[,\n]/).map(w => w.trim().toLowerCase()).filter(w => w.length > 1).slice(0, 200);
function wordGuard(set, ...texts) {
  const hay = texts.join(' \n ').toLowerCase();
  const hit = wordList(set).find(w => new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{N}])', 'u').test(hay));
  if (hit) throw new ApiError(400, 'BLOCKED_WORD', 'Tulisan mengandung kata yang tidak diizinkan di forum. Ubah lalu coba lagi.');
}
async function dupGuard(sb, u, content) {
  if (content.length < 20) return;
  const since = new Date(Date.now() - 600000).toISOString();
  const { data } = await sb.from('forum_posts').select('content').eq('user_id', String(u.id)).gte('created_at', since).limit(20);
  if ((data || []).some(p => p.content === content)) throw new ApiError(409, 'DUPLICATE', 'Tulisan yang sama sudah Anda kirim beberapa menit lalu.');
}
// Mode lambat per tag: baris "idtag=detik" di pengaturan; berlaku untuk balasan di diskusi yang sama.
const slowMap = set => new Map(String(set?.slow_tags || '').split(/[,\n]/).map(l => l.split('=').map(x => x.trim())).filter(([t, s]) => t && +s > 0).map(([t, s]) => [t, Math.min(3600, +s)]));
async function slowGuard(sb, u, set, d) {
  const m = slowMap(set), wait = Math.max(0, ...(d.tag_ids || []).map(t => m.get(t) || 0));
  if (!wait) return;
  const { data } = await sb.from('forum_posts').select('created_at').eq('user_id', String(u.id)).eq('discussion_id', d.id).order('created_at', { ascending: false }).limit(1);
  const left = data?.[0] ? wait - (Date.now() - Date.parse(data[0].created_at)) / 1000 : 0;
  if (left > 0) throw new ApiError(429, 'SLOW_MODE', `Mode lambat aktif. Tunggu ${Math.ceil(left)} detik sebelum membalas lagi.`, { retry_after: Math.ceil(left) });
}
const mentionsOf = text => [...new Set((String(text).match(/(?:^|[^\w@])@([A-Za-z0-9_.-]{3,30})/g) || []).map(m => m.replace(/^[^@]*@/, '').toLowerCase()))].slice(0, 10);
async function resolveMentions(sb, text) {
  const names = mentionsOf(text);
  if (!names.length) return [];
  const { data } = await sb.from('user_accounts').select('id,username').in('username', names);
  const got = new Map((data || []).map(r => [r.username.toLowerCase(), r]));
  const { data: all } = await sb.from('user_accounts').select('id,username');
  (all || []).forEach(r => { if (names.includes(String(r.username).toLowerCase())) got.set(String(r.username).toLowerCase(), r); });
  return [...got.values()];
}
const mutedNow = st => st?.muted_until && new Date(st.muted_until) > new Date();
function muteGuard(st, kind, u) {
  if (String(u?.username || '').toLowerCase() === AI_NAME) throw new ApiError(403, 'FORBIDDEN', 'Nama pengguna ini dicadangkan untuk AI Assistant.');
  if (!mutedNow(st)) return;
  const sc = st.mute_scope || 'all';
  if (sc === 'all' || sc === kind) throw new ApiError(403, 'MUTED', `Anda di-mute di forum sampai ${new Date(st.muted_until).toLocaleString('id-ID')}${sc === 'replies' ? ' (tidak bisa membalas)' : sc === 'topics' ? ' (tidak bisa membuat postingan)' : ''}.${st.mute_reason ? ' Alasan: ' + st.mute_reason : ''}`);
}
async function aiReply(sb, d, asker, question, fetchImpl) {
  try {
    const since = new Date(Date.now() - 3600e3).toISOString();
    const { data: rc } = await sb.from('forum_posts').select('id').eq('user_id', String(asker.id)).contains('mentions', [AI_NAME]).gt('created_at', since).limit(12);
    if ((rc || []).length > 10) return 'limit';
    const set = await settings(sb);
    const { data: day } = await sb.from('forum_posts').select('id').eq('user_id', String(asker.id)).contains('mentions', [AI_NAME]).gt('created_at', new Date(Date.now() - 86400e3).toISOString()).limit(set.ai_daily_limit + 1);
    if ((day || []).length >= set.ai_daily_limit) return 'daily';
    const { mode, lang } = detectMode(question);
    const span = mode === 'summary' ? 30 : 10;
    const { data: ps } = await sb.from('forum_posts').select('id,number,username,content,is_ai').eq('discussion_id', d.id).eq('is_approved', true).eq('is_hidden', false).order('number', { ascending: false }).limit(span);
    let hist = (ps || []).reverse();
    // Jawaban MindAI yang banyak 👎 tidak dipakai sebagai konteks agar tidak mengulang kesalahan.
    const badAi = new Set([...(await aiNetVotes(sb, hist.filter(x => x.is_ai).map(x => x.id)))].filter(([, n]) => n < 0).map(([id]) => id));
    hist = hist.filter(x => !(x.is_ai && badAi.has(String(x.id))));
    if (hist.length && hist[0].number > 1) { const { data: f } = await sb.from('forum_posts').select('number,username,content').eq('discussion_id', d.id).eq('number', 1).maybeSingle(); if (f) hist = [f, ...hist]; }
    // Sumber yang relevan dengan pertanyaan (kemiripan makna) ikut disertakan, walau berada di luar 10 post terakhir.
    try {
      const v = await embedText(String(question).slice(0, 500), 'RETRIEVAL_QUERY', fetchImpl);
      const have = new Set(hist.map(x => String(x.id)));
      const extra = (await matchPosts(sb, v, 12, 0.6)).filter(r => String(r.discussion_id) === String(d.id) && !r.is_ai_hidden && !have.has(String(r.id))).slice(0, 4);
      if (extra.length) { hist = [...hist, ...extra.map(r => ({ id: r.id, number: r.number, username: r.username, content: r.content, is_ai: false }))].sort((a, b) => (a.number || 0) - (b.number || 0)); }
    } catch { /* pencarian relevansi bersifat opsional */ }
    let tags = [];
    if (mode === 'tags') { const { data: tg } = await sb.from('forum_tags').select('id,name,restricted'); tags = (tg || []).filter(t => !t.restricted).map(t => `${t.id} (${t.name})`); }
    const text = await askAI({ title: d.title, history: hist.map(h => ({ user: h.username, text: h.content, number: h.number })), asker: asker.username, question, mode, lang, tags }, fetchImpl);
    if (!text) return 'unavailable';
    const { data: mx } = await sb.from('forum_posts').select('number').eq('discussion_id', d.id).order('number', { ascending: false }).limit(1);
    const number = (mx?.[0]?.number || 0) + 1; const now = new Date().toISOString();
    const p = must(await sb.from('forum_posts').insert({ discussion_id: d.id, number, user_id: AI_UID, username: AI_NAME, content: text, created_at: now, is_approved: true, is_ai: true, mentions: [asker.username] }).select('id,number').single());
    await recount(sb, d.id);
    await notify(sb, [{ user_id: String(asker.id), type: 'mention', from_user: AI_NAME, discussion_id: d.id, post_id: p.id, post_number: number, title: d.title }]);
    // Log moderasi: tugas & hasil saja, tanpa pertanyaan atau identitas penanya.
    await auditLog(sb, null, { username: AI_NAME, role: 'ai' }, 'forum_ai_answer', String(p.id), { mode, lang });
    return 'ok';
  } catch { return 'unavailable'; }
}
export const _aiFetch = { impl: undefined };
const cleanContent = (c, min = 1) => {
  const t = String(c ?? '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  if (t.length < min) throw new ApiError(400, 'VALIDATION', 'Isi tidak boleh kosong.');
  if (t.length > 20000) throw new ApiError(400, 'VALIDATION', 'Isi terlalu panjang (maks 20.000 karakter).');
  return t;
};
async function cooldown(sb, u, perms, set) {
  if (can(perms, 'discussion.skip_approval') || isMod(perms) || !set.post_cooldown_sec) return;
  const { data } = await sb.from('forum_posts').select('created_at').eq('user_id', String(u.id)).order('created_at', { ascending: false }).limit(1);
  if (data?.[0] && Date.now() - Date.parse(data[0].created_at) < set.post_cooldown_sec * 1000) throw new ApiError(429, 'RATE_LIMIT', `Tunggu ${set.post_cooldown_sec} detik sebelum posting lagi.`);
}
async function needsApproval(sb, u, perms, set) {
  if (!set.approve_first_posts || isMod(perms) || can(perms, 'discussion.skip_approval')) return false;
  const { data } = await sb.from('forum_posts').select('id').eq('user_id', String(u.id)).eq('is_approved', true).limit(set.approve_first_posts);
  return (data || []).length < set.approve_first_posts;
}
async function recount(sb, id) {
  const { data } = await sb.from('forum_posts').select('number,username,created_at').eq('discussion_id', id).eq('is_approved', true).eq('is_hidden', false).order('number', { ascending: true });
  const rows = data || [];
  const last = rows[rows.length - 1];
  await sb.from('forum_discussions').update({ comment_count: Math.max(0, rows.length - 1), ...(last ? { last_post_at: last.created_at, last_username: last.username } : {}) }).eq('id', id);
}
const discView = (d, mod) => ({
  id: d.id, title: d.title, slug: d.slug, tags: d.tag_ids || [], user: d.username, created_at: d.created_at, last_post_at: d.last_post_at, last_user: d.last_username,
  replies: d.comment_count, views: d.view_count || 0, sticky: d.is_sticky, locked: d.is_locked, hidden: d.is_hidden, approved: d.is_approved, has_poll: !!d.poll
});
async function tagsAll(sb) { const { data } = await sb.from('forum_tags').select('*').order('position', { ascending: true }); return data || []; }
const canSeeTags = (tags, perms) => new Set(tags.filter(t => !t.restricted || isMod(perms)).map(t => t.id));

/* ---------------- PUBLIK ---------------- */
export async function home(req, body, sb) {
  const u = await optUser(req, body, sb); const perms = await permsOf(sb, u); const set = await settings(sb);
  if (set.view_requires_login && !u) return ok({ settings: pubSet(set), requires_login: true, tags: [], me: null });
  const tags = await tagsAll(sb);
  const vis = tags.filter(t => !t.restricted || isMod(perms));
  const counts = await Promise.all(vis.map(t => sb.from('forum_discussions').select('id', { count: 'exact', head: true }).contains('tag_ids', [t.id]).eq('is_hidden', false).eq('is_approved', true)));
  const [d, p, m] = await Promise.all([
    sb.from('forum_discussions').select('id', { count: 'exact', head: true }).eq('is_hidden', false).eq('is_approved', true),
    sb.from('forum_posts').select('id', { count: 'exact', head: true }).eq('is_hidden', false).eq('is_approved', true),
    sb.from('user_accounts').select('id', { count: 'exact', head: true })
  ]);
  if (d.error) throw dbErr(d.error);
  let me = null;
  if (u) {
    const st = await stateOf(sb, u.id);
    const { count } = await sb.from('forum_notifications').select('id', { count: 'exact', head: true }).eq('user_id', String(u.id)).eq('is_read', false);
    let flags = 0; if (can(perms, 'flag.view')) { const r = await sb.from('forum_flags').select('id', { count: 'exact', head: true }).eq('status', 'open'); flags = r.count || 0; }
    me = { id: u.id, username: u.username, role: roleOf(u), verified: !!u.verified, perms: [...perms], unread: count || 0, open_flags: flags, suspended: suspendedNow(st) ? { until: st.suspended_until, reason: st.suspend_reason } : null, muted: mutedNow(st) ? { until: st.muted_until, scope: st.mute_scope || 'all', reason: st.mute_reason || null } : null, bio: st?.bio || '', accent: st?.accent || '', notif_prefs: st?.notif_prefs || {} };
  }
  return ok({ settings: pubSet(set), tags: vis.map((t, i) => ({ id: t.id, name: t.name, description: t.description, color: t.color, icon: t.icon, parent: t.parent, restricted: t.restricted, position: t.position, count: counts[i].count || 0 })), users: me ? await userMap(sb, [me.username]) : {}, stats: { discussions: d.count || 0, posts: p.count || 0, members: m.count || 0 }, me, emoji: EMOJI, perms_catalog: ALL_PERMS });
}
const pubSet = s => ({ title: s.title, description: s.description, welcome_title: s.welcome_title, welcome_text: s.welcome_text, reactions: s.reactions, polls: s.polls, view_requires_login: s.view_requires_login });

export async function list(req, body, sb) {
  const u = await optUser(req, body, sb); const perms = await permsOf(sb, u); const set = await settings(sb);
  if (set.view_requires_login && !u) throw new ApiError(401, 'AUTH_REQUIRED', 'Masuk untuk melihat forum.');
  const mod = isMod(perms), page = Math.max(1, +body.page || 1), tag = cleanStr(body.tag, 40), sort = ['latest', 'top', 'newest', 'oldest', 'rekomendasi', 'trending', 'unanswered'].includes(body.sort) ? body.sort : 'latest', filter = cleanStr(body.filter, 20);
  const tags = await tagsAll(sb), visible = canSeeTags(tags, perms);
  let q = sb.from('forum_discussions').select('*');
  if (filter === 'hidden' && mod) q = q.eq('is_hidden', true); else if (filter === 'pending' && mod) q = q.eq('is_approved', false); else q = q.eq('is_hidden', false);
  if (!(filter === 'pending' && mod)) { if (!mod) q = u ? q.or(`is_approved.eq.true,user_id.eq.${String(u.id).replace(/[^\w-]/g, '')}`) : q.eq('is_approved', true); else if (filter !== 'hidden') q = q.eq('is_approved', true); }
  if (tag) { if (!visible.has(tag)) return ok({ discussions: [], users: {}, page, more: false }); q = q.contains('tag_ids', [tag]); }
  if (filter === 'mine' && u) q = q.eq('user_id', String(u.id));
  let followIds = null;
  if (filter === 'following') { if (!u) throw new ApiError(401, 'AUTH_REQUIRED', 'Masuk untuk melihat diskusi yang Anda ikuti.'); const { data } = await sb.from('forum_follows').select('discussion_id').eq('user_id', String(u.id)).eq('state', 'follow'); followIds = (data || []).map(x => x.discussion_id); if (!followIds.length) return ok({ discussions: [], users: {}, page, more: false }); q = q.in('id', followIds); }
  const col = sort === 'top' ? 'comment_count' : sort === 'latest' ? 'last_post_at' : 'created_at';
  if (sort === 'unanswered') q = q.eq('comment_count', 0);
  if (sort === 'rekomendasi' || sort === 'trending') q = q.order('is_sticky', { ascending: false }).order('last_post_at', { ascending: false }).range(0, 149);
  else q = q.order('is_sticky', { ascending: false }).order(col, { ascending: sort === 'oldest' }).range((page - 1) * PAGE, page * PAGE);
  let rows = must(await q);
  if (sort === 'trending') {
    // Tren: jumlah balasan 24 jam terakhir, dari peserta unik agar satu orang tidak bisa mendongkrak sendiri.
    const who = new Map();
    if (rows.length) {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { data: rc } = await sb.from('forum_posts').select('discussion_id,user_id,number').in('discussion_id', rows.map(d => d.id)).gte('created_at', since).eq('is_hidden', false).eq('is_approved', true).limit(5000);
      (rc || []).filter(x => x.number > 1).forEach(x => { const s = who.get(x.discussion_id) || new Set(); s.add(String(x.user_id)); who.set(x.discussion_id, s); });
    }
    const hot = rows.filter(d => who.has(d.id)).sort((a, b) => who.get(b.id).size - who.get(a.id).size || Date.parse(b.last_post_at) - Date.parse(a.last_post_at));
    const start = (page - 1) * PAGE;
    rows = hot.slice(start, start + PAGE + 1);
  }
  if (sort === 'rekomendasi') {
    // Algoritma rekomendasi: skor = keterlibatan (balasan, dilihat) dibagi usia diskusi (peluruhan waktu),
    // dengan dorongan untuk penulis yang Anda ikuti. Sematan tetap di atas.
    let boost = new Set(), tagAff = new Map();
    if (u) {
      try { const { data: fo } = await sb.from('forum_user_follows').select('followed_id').eq('follower_id', String(u.id)); boost = new Set((fo || []).map(x => String(x.followed_id))); } catch { /* tabel belum ada */ }
      // Afinitas tag: tag dari diskusi yang pernah Anda balas atau tulis (30 terakhir).
      try {
        const { data: mine } = await sb.from('forum_posts').select('discussion_id').eq('user_id', String(u.id)).order('created_at', { ascending: false }).limit(30);
        const ids = [...new Set((mine || []).map(x => x.discussion_id))];
        if (ids.length) { const { data: ds } = await sb.from('forum_discussions').select('id,tag_ids').in('id', ids); (ds || []).forEach(d => (d.tag_ids || []).forEach(t => tagAff.set(t, (tagAff.get(t) || 0) + 1))); }
      } catch { /* abaikan */ }
    }
    // Anggota baru (<14 hari) mendapat dorongan kecil agar postingannya terlihat.
    const authors = [...new Set(rows.map(d => String(d.user_id)))];
    const joined = new Map(), burst = new Map();
    try { const { data: us } = await sb.from('user_accounts').select('id,created_at').in('id', authors); (us || []).forEach(x => joined.set(String(x.id), Date.parse(x.created_at))); } catch { /* abaikan */ }
    // Penalti spam: penulis yang mengirim >10 post dalam 24 jam diturunkan peringkatnya.
    try {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { data: rc } = await sb.from('forum_posts').select('user_id').in('user_id', authors).gte('created_at', since).limit(5000);
      (rc || []).forEach(x => burst.set(String(x.user_id), (burst.get(String(x.user_id)) || 0) + 1));
    } catch { /* abaikan */ }
    const now = Date.now(), maxAff = Math.max(1, ...tagAff.values());
    const scored = rows.map(d => {
      const ageH = Math.max(0, (now - Date.parse(d.last_post_at || d.created_at || now))) / 3600000;
      // Keterlibatan: balasan & dilihat, dengan batas atas agar satu diskusi tidak mendominasi.
      const eng = Math.min(60, (d.comment_count || 0) * 3) + Math.min(40, (d.view_count || 0) * 0.05) + 1;
      let s = eng / Math.pow(ageH + 2, 1.3);
      if (boost.has(String(d.user_id))) s *= 1.25;
      if (tagAff.size) { const ov = (d.tag_ids || []).reduce((m, t) => Math.max(m, tagAff.get(t) || 0), 0); s *= 1 + 0.3 * (ov / maxAff); }
      const j = joined.get(String(d.user_id)); if (j && now - j < 14 * 86400000) s *= 1.15;
      if ((burst.get(String(d.user_id)) || 0) > 10) s *= 0.5;
      return { d, s: d.is_sticky ? s + 1e9 : s };
    }).sort((a, b) => b.s - a.s);
    // Pemerataan: maksimal 2 diskusi per penulis dalam satu halaman (sematan dikecualikan).
    const perAuthor = new Map(), picked = [], rest = [];
    for (const x of scored) {
      const k = String(x.d.user_id), c = perAuthor.get(k) || 0;
      if (x.d.is_sticky || c < 2) { picked.push(x); perAuthor.set(k, c + 1); } else rest.push(x);
    }
    const merged = [...picked, ...rest];
    const start = (page - 1) * PAGE;
    rows = merged.slice(start, start + PAGE + 1).map(x => x.d);
    rows.more = merged.length > start + PAGE;
  }
  const bl = u ? await blocksOf(sb, u.id) : { iBlocked: new Set() };
  const more = sort === 'rekomendasi' ? !!rows.more : rows.length > PAGE, ds = rows.slice(0, PAGE).filter(d => !bl.iBlocked.has(String(d.user_id))).filter(d => (d.tag_ids || []).every(t => visible.has(t) || !tags.find(x => x.id === t)));
  let fmap = new Map();
  if (u && ds.length) { const { data } = await sb.from('forum_follows').select('discussion_id,state,last_read').eq('user_id', String(u.id)).in('discussion_id', ds.map(d => d.id)); fmap = new Map((data || []).map(x => [x.discussion_id, x])); }
  const out = ds.filter(d => (fmap.get(d.id)?.state) !== 'ignore' || filter === 'following').map(d => { const f = fmap.get(d.id); return { ...discView(d, mod), me: f ? { state: f.state, last_read: f.last_read, unread: Math.max(0, d.comment_count + 1 - f.last_read) } : u ? { state: 'none', last_read: 0, unread: d.comment_count + 1 } : null }; });
  return ok({ discussions: out, users: await userMap(sb, out.flatMap(d => [d.user, d.last_user])), page, more });
}

export async function get(req, body, sb) {
  const u = await optUser(req, body, sb); const perms = await permsOf(sb, u); const set = await settings(sb); const mod = isMod(perms);
  if (set.view_requires_login && !u) throw new ApiError(401, 'AUTH_REQUIRED', 'Masuk untuk melihat forum.');
  const id = Number(body.id); if (!id) throw new ApiError(400, 'VALIDATION', 'ID diskusi tidak valid.');
  const { data: d } = await sb.from('forum_discussions').select('*').eq('id', id).maybeSingle();
  if (!d || (d.is_hidden && !mod) || (!d.is_approved && !mod && String(d.user_id) !== String(u?.id))) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  const tags = await tagsAll(sb);
  if ((d.tag_ids || []).some(t => tags.find(x => x.id === t)?.restricted) && !mod) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  let q = sb.from('forum_posts').select('*').eq('discussion_id', id).order('number', { ascending: true });
  const all = must(await sb.from('forum_posts').select('number,is_approved,user_id').eq('discussion_id', id).order('number', { ascending: true }));
  const vis = all.filter(p => p.is_approved || mod || String(p.user_id) === String(u?.id));
  const total = vis.length, near = Math.max(0, +body.near || 0);
  let page = Math.max(1, +body.page || 1);
  if (near) { const idx = vis.findIndex(p => p.number >= near); page = Math.floor((idx < 0 ? total - 1 : idx) / POSTS_PER) + 1; }
  const nums = vis.slice((page - 1) * POSTS_PER, page * POSTS_PER).map(p => p.number);
  const posts = nums.length ? must(await sb.from('forum_posts').select('*').eq('discussion_id', id).in('number', nums).order('number', { ascending: true })) : [];
  const pids = posts.map(p => p.id);
  const [lk, rc, fl] = await Promise.all([
    pids.length ? sb.from('forum_likes').select('post_id,user_id').in('post_id', pids) : { data: [] },
    pids.length ? sb.from('forum_reactions').select('post_id,user_id,emoji').in('post_id', pids) : { data: [] },
    mod && pids.length ? sb.from('forum_flags').select('id,post_id,reason,detail,reporter,created_at').eq('status', 'open').in('post_id', pids) : { data: [] }
  ]);
  const likes = lk.data || [], reacts = rc.data || [], flags = fl.data || [];
  const bl = u ? await blocksOf(sb, u.id) : { iBlocked: new Set() };
  const pinRows = ((await sb.from('forum_posts').select('id,number,username,user_id,content,created_at').eq('discussion_id', id).eq('is_pinned', true).eq('is_hidden', false).eq('is_approved', true).order('number', { ascending: true })).data || []).filter(p => !bl.iBlocked.has(String(p.user_id)));
  const pinned = pinRows.map(p => ({ id: p.id, number: p.number, user: p.username, excerpt: p.content.replace(/\s+/g, ' ').slice(0, 180), created_at: p.created_at }));
  const users = await userMap(sb, [d.username, ...posts.map(p => p.username), ...posts.map(p => p.edited_by), ...pinned.map(p => p.user)]);
  const likerNames = {};
  if (likes.length) { const { data: us } = await sb.from('user_accounts').select('id,username').in('id', [...new Set(likes.map(l => l.user_id))]); const m = new Map((us || []).map(x => [String(x.id), x.username])); likes.forEach(l => { (likerNames[l.post_id] ||= []).push(m.get(String(l.user_id))); }); }
  const parentIds = [...new Set(posts.map(p => p.reply_to_id).filter(Boolean))];
  const parents = new Map();
  if (parentIds.length) (await sb.from('forum_posts').select('id,number,username,user_id,content,is_hidden,is_approved').in('id', parentIds)).data?.forEach(x => parents.set(String(x.id), x));
  const outPosts = posts.map(p => {
    const par = p.reply_to_id ? parents.get(String(p.reply_to_id)) : null;
    const parOk = par && !par.is_hidden && par.is_approved && !(u && bl.iBlocked.has(String(par.user_id)));
    const replyTo = par ? { id: par.id, number: par.number, user: parOk ? par.username : null, excerpt: parOk ? String(par.content || '').replace(/\s+/g, ' ').slice(0, 140) : null, unavailable: !parOk } : null;
    const blk = !!u && bl.iBlocked.has(String(p.user_id)); const hid = p.is_hidden, canSee = (!hid || mod) && !blk, mine = u && String(p.user_id) === String(u.id);
    const rx = {}; reacts.filter(r => r.post_id === p.id).forEach(r => { rx[r.emoji] = (rx[r.emoji] || 0) + 1; });
    return { id: p.id, number: p.number, reply_to: replyTo, user: p.username, content: canSee ? p.content : null, created_at: p.created_at, edited_at: p.edited_at, edited_by: p.edited_by, hidden: hid, blocked: blk, pinned: !!p.is_pinned, ai: !!p.is_ai, confidence: p.is_ai && canSee ? confidenceOf(p.content) : null, hidden_by: canSee ? p.hidden_by : null, approved: p.is_approved,
      likes: likes.filter(l => l.post_id === p.id).length, liked: !!u && likes.some(l => l.post_id === p.id && String(l.user_id) === String(u.id)), likers: (likerNames[p.id] || []).filter(Boolean).slice(0, 6),
      best: !!p.is_best, reactions: rx, my_reaction: u ? reacts.find(r => r.post_id === p.id && String(r.user_id) === String(u.id))?.emoji || null : null, mine: !!mine, flags: flags.filter(f => f.post_id === p.id) };
  });
  let poll = null;
  if (d.poll) { const { data: vs } = await sb.from('forum_poll_votes').select('option_id,user_id').eq('discussion_id', id); const votes = vs || []; poll = { ...d.poll, votes: Object.fromEntries((d.poll.options || []).map(o => [o.id, votes.filter(v => v.option_id === o.id).length])), voters: new Set(votes.map(v => v.user_id)).size, mine: u ? votes.filter(v => String(v.user_id) === String(u.id)).map(v => v.option_id) : [], closed: !!d.poll.ends && Date.parse(d.poll.ends) < Date.now() }; }
  let me = null;
  if (u) {
    const { data: f } = await sb.from('forum_follows').select('state,last_read').eq('user_id', String(u.id)).eq('discussion_id', id).maybeSingle();
    me = { state: f?.state || 'none', last_read: f?.last_read || 0 };
    const maxn = nums[nums.length - 1] || 0;
    if (maxn > (f?.last_read || 0)) await sb.from('forum_follows').upsert({ user_id: String(u.id), discussion_id: id, state: f?.state || 'none', last_read: maxn }, { onConflict: 'user_id,discussion_id' });
  }
  sb.from('forum_discussions').update({ view_count: (d.view_count || 0) + 1 }).eq('id', id).then(() => {}, () => {});
  return ok({ pinned, discussion: { ...discView(d, mod), user_id: undefined }, posts: outPosts, poll, users, me, page, pages: Math.max(1, Math.ceil(total / POSTS_PER)), total, numbers: vis.map(p => p.number), tags: tags.filter(t => (d.tag_ids || []).includes(t.id)).map(t => ({ id: t.id, name: t.name, color: t.color, icon: t.icon })), locked_for_me: d.is_locked && !mod });
}

// Selisih suka-tidak (👍 - 👎) untuk jawaban MindAI. Dipakai untuk menurunkan jawaban yang kurang tepat.
async function aiNetVotes(sb, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const { data } = await sb.from('forum_ai_feedback').select('post_id,vote').in('post_id', ids);
  for (const r of data || []) out.set(String(r.post_id), (out.get(String(r.post_id)) || 0) + Number(r.vote || 0));
  return out;
}

// Saran langsung saat mengetik di kotak cari (tanpa Enter): versi ringan dari search.
export async function suggest(req, body, sb) {
  const q = cleanStr(body.q, 80).replace(/[%_,()*\\]/g, ' ').trim();
  if (q.length < 2) return ok({ q, discussions: [], posts: [] });
  const r = await search(req, { q }, sb);
  const j = r.body || {};
  return ok({
    q,
    discussions: (j.discussions || []).slice(0, 5).map(d => ({ id: d.id, title: d.title, slug: d.slug, tags: d.tags })),
    posts: (j.posts || []).slice(0, 3).map(p => ({ id: p.id, discussion_id: p.discussion_id, number: p.number, title: p.title, snippet: String(p.snippet || '').slice(0, 120) }))
  });
}

// Panggilan embedding memakai biaya API. Dibatasi per IP agar pengunjung tanpa akun tidak bisa membebani layanan.
async function semanticAllowed(req, sb) {
  const ip = clientIp(req) || 'unknown';
  try {
    await enforceLimit(sb, 'semantic', ip, 30, 600);
    await recordAttempt(sb, 'semantic', ip);
    return true;
  } catch (e) { return false; }
}

export async function search(req, body, sb) {
  const u = await optUser(req, body, sb); const perms = await permsOf(sb, u); const mod = isMod(perms);
  const qs = cleanStr(body.q, 80).replace(/[%_,()*\\]/g, ' ').trim();
  if (qs.length < 2) throw new ApiError(400, 'VALIDATION', 'Kata kunci minimal 2 karakter.');
  const [t, p] = await Promise.all([
    sb.from('forum_discussions').select('*').ilike('title', `%${qs}%`).eq('is_hidden', false).eq('is_approved', true).order('last_post_at', { ascending: false }).limit(15),
    sb.from('forum_posts').select('id,discussion_id,number,username,content,created_at,is_ai').ilike('content', `%${qs}%`).eq('is_hidden', false).eq('is_approved', true).order('created_at', { ascending: false }).limit(20)
  ]);
  const tags = await tagsAll(sb), vis = canSeeTags(tags, perms);
  const lq = qs.toLowerCase(), rel = s => { const l = String(s || '').toLowerCase(); return l === lq ? 3 : l.startsWith(lq) ? 2 : l.includes(lq) ? 1 : 0; };
  // Skor gabungan: kecocokan judul, jumlah balasan & dilihat (skala log), dan kesegaran (meluruh dalam 90 hari).
  const nowMs = Date.now(), dscore = d => rel(d.title) * 3 + Math.log1p(d.comment_count || 0) * 0.6 + Math.log1p(d.view_count || 0) * 0.3 + Math.exp(-(nowMs - Date.parse(d.last_post_at || 0)) / (90 * 864e5)) * 1.5;
  const dis = (t.data || []).filter(d => (d.tag_ids || []).every(x => vis.has(x) || !tags.find(y => y.id === x))).sort((a, b) => dscore(b) - dscore(a));
  const pd = new Map(); const ids = [...new Set((p.data || []).map(x => x.discussion_id))];
  if (ids.length) { const { data } = await sb.from('forum_discussions').select('id,title,tag_ids,is_hidden,is_approved').in('id', ids); (data || []).forEach(d => pd.set(d.id, d)); }
  const posts = (p.data || []).filter(x => { const d = pd.get(x.discussion_id); return d && !d.is_hidden && d.is_approved && (d.tag_ids || []).every(y => vis.has(y) || !tags.find(z => z.id === y)); }).map(x => {
    // Peringkat post: judul diskusi cocok lebih dulu, lalu jumlah kemunculan kata kunci.
    x._score = rel(pd.get(x.discussion_id).title) + Math.min(3, lq ? (x.content.toLowerCase().split(lq).length - 1) : 0) / 4;
    const i = x.content.toLowerCase().indexOf(qs.toLowerCase()); const s = Math.max(0, i - 60);
    return { id: x.id, is_ai: !!x.is_ai, discussion_id: x.discussion_id, number: x.number, title: pd.get(x.discussion_id).title, user: x.username, created_at: x.created_at, snippet: (s ? '…' : '') + x.content.slice(s, s + 200).replace(/\n+/g, ' ') + (x.content.length > s + 200 ? '…' : '') };
  });
  // Pencarian semantik: bila hasil kata kunci sedikit, tambahkan post yang maknanya dekat.
  if (posts.length < 5 && !body.nosem && await semanticAllowed(req, sb)) {
    const seen = new Set(posts.map(x => x.id));
    const sem = (await semanticPosts(sb, qs)).filter(r => !seen.has(r.id));
    if (sem.length) {
      const { data: sd } = await sb.from('forum_discussions').select('id,title,tag_ids,is_hidden,is_approved').in('id', [...new Set(sem.map(r => r.discussion_id))]);
      const sdm = new Map((sd || []).map(d => [d.id, d]));
      for (const r of sem) {
        const d = sdm.get(r.discussion_id);
        if (!d || d.is_hidden || !d.is_approved || !(d.tag_ids || []).every(y => vis.has(y) || !tags.find(z => z.id === y))) continue;
        posts.push({ id: r.id, discussion_id: r.discussion_id, number: r.number, title: d.title, user: r.username, created_at: r.created_at, snippet: String(r.content || '').replace(/\n+/g, ' ').slice(0, 200), _score: 0 });
      }
    }
  }
  // Jawaban MindAI: yang banyak 👎 disembunyikan dari hasil, yang banyak 👍 diangkat.
  const aiIds = posts.filter(x => x.is_ai).map(x => x.id);
  if (aiIds.length) {
    const net = await aiNetVotes(sb, aiIds);
    for (let i = posts.length - 1; i >= 0; i--) {
      const x = posts[i]; if (!x.is_ai) continue;
      const n = net.get(String(x.id)) || 0;
      if (n < 0) posts.splice(i, 1); else if (n > 0) x._score = (x._score || 0) + 1;
    }
  }
  posts.forEach(x => { delete x.is_ai; });
  posts.sort((a, b) => b._score - a._score || Date.parse(b.created_at) - Date.parse(a.created_at)); posts.forEach(x => delete x._score);
  return ok({ q: qs, discussions: dis.map(d => discView(d, mod)), posts, users: await userMap(sb, [...dis.map(d => d.username), ...posts.map(p => p.user)]) });
}

async function aiProfile(sb, me) {
  const ps = (await sb.from('forum_posts').select('id,discussion_id,number,content,created_at').eq('user_id', AI_UID).eq('is_hidden', false).order('created_at', { ascending: false }).limit(15)).data || [];
  const dm = new Map(); if (ps.length) ((await sb.from('forum_discussions').select('id,title,is_hidden,is_approved,tag_ids').in('id', [...new Set(ps.map(p => p.discussion_id))])).data || []).forEach(d => dm.set(d.id, d));
  const tags = await tagsAll(sb), vis = canSeeTags(tags, await permsOf(sb, me));
  return ok({ user: { ...AI_PROFILE, bio: 'Asisten AI resmi Forum MindHUB. Mention @mindai di diskusi mana pun untuk meminta bantuan — jawabannya mengikuti konteks diskusi tersebut. Kamu bisa menanyakan cara memakai fitur, ringkasan diskusi, atau ide solusi.', badges: [], website: '', location: 'Mindspace Studio', cover: '#8b5cf6' }, stats: { discussions: 0, posts: ps.length, likes: 0 }, level: { n: 5, name: 'Asisten Resmi', points: 0, next: null }, heat: {}, pinned: [], blocked: false, muted: null,
    posts: ps.filter(p => { const d = dm.get(p.discussion_id); return d && !d.is_hidden && d.is_approved && (d.tag_ids || []).every(x => vis.has(x) || !tags.find(y => y.id === x)); }).map(p => ({ id: p.id, discussion_id: p.discussion_id, number: p.number, title: dm.get(p.discussion_id).title, content: p.content.slice(0, 280), created_at: p.created_at })), discussions: [], self: false, ai: true });
}
export async function userProfile(req, body, sb) {
  const me = await optUser(req, body, sb); const perms = await permsOf(sb, me); const mod = isMod(perms);
  const name = cleanStr(body.username, 40);
  const { data: u } = await sb.from('user_accounts').select('id,username,role,verified,created_at,avatar_url').ilike('username', name).maybeSingle();
  if (!u && name.toLowerCase() === AI_NAME) return aiProfile(sb, me);
  if (!u) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  const uid = String(u.id), st = await stateOf(sb, uid);
  const tags = await tagsAll(sb), vis = canSeeTags(tags, perms);
  const [dc, pc, pr, dr, bd] = await Promise.all([
    sb.from('forum_discussions').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true),
    sb.from('forum_posts').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true),
    sb.from('forum_posts').select('id,discussion_id,number,content,created_at').eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true).order('created_at', { ascending: false }).limit(15),
    sb.from('forum_discussions').select('*').eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true).order('created_at', { ascending: false }).limit(10),
    forumBadgesFor(sb, u)
  ]);
  const myPosts = pr.data || []; const dmap = new Map();
  if (myPosts.length) { const { data } = await sb.from('forum_discussions').select('id,title,tag_ids,is_hidden,is_approved').in('id', [...new Set(myPosts.map(p => p.discussion_id))]); (data || []).forEach(d => dmap.set(d.id, d)); }
  const pids = (await sb.from('forum_posts').select('id').eq('user_id', uid).limit(500)).data || [];
  let likesRecv = 0; if (pids.length) likesRecv = (await sb.from('forum_likes').select('post_id', { count: 'exact', head: true }).in('post_id', pids.map(p => p.id))).count || 0;
  const um = await userMap(sb, [u.username]);
  const since = new Date(Date.now() - 84 * 864e5).toISOString();
  const act = (await sb.from('forum_posts').select('created_at').eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true).gt('created_at', since).limit(2000)).data || [];
  const heat = {}; act.forEach(p => { const k = String(p.created_at).slice(0, 10); heat[k] = (heat[k] || 0) + 1; });
  const pinIds = Array.isArray(st?.pins) ? st.pins.map(Number).filter(Boolean).slice(0, 3) : [];
  const pinned = pinIds.length ? ((await sb.from('forum_discussions').select('*').in('id', pinIds).eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true)).data || []).filter(d => (d.tag_ids || []).every(x => vis.has(x) || !tags.find(y => y.id === x))).map(d => discView(d, mod)) : [];
  const bl = me ? await blocksOf(sb, me.id) : { iBlocked: new Set() };
  const points = (dc.count || 0) * 5 + (pc.count || 0) * 2 + likesRecv;
  const LV = [[0, 'Pendatang'], [20, 'Anggota Aktif'], [100, 'Kontributor'], [300, 'Veteran'], [800, 'Legenda']];
  let li = 0; LV.forEach((l, i) => { if (points >= l[0]) li = i; });
  const level = { n: li + 1, name: LV[li][1], points, next: LV[li + 1] ? LV[li + 1][0] : null };
  const self0 = !!me && String(me.id) === uid;
  const fl = await followInfo(sb, uid, me ? String(me.id) : null);
  // Fitur 18: pencapaian otomatis dari aktivitas forum (tanpa tabel baru).
  let bestC = 0; try { const r = await sb.from('forum_posts').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('is_best', true); bestC = r.count || 0; } catch { /* kolom is_best belum ada */ }
  const achievements = [bestC >= 1 && { id: 'best-answer', name: 'Jawaban Terbaik', icon: '⭐' }, (dc.count || 0) >= 5 && { id: 'prolific', name: 'Penulis Produktif', icon: '✍️' }, (pc.count || 0) >= 50 && { id: 'expert', name: 'Pakar Diskusi', icon: '🎓' }].filter(Boolean);
  return ok({ achievements, level, heat, pinned, blocked: bl.iBlocked.has(uid), muted: mutedNow(st) && (mod || self0) ? { until: st.muted_until, scope: st.mute_scope || 'all', reason: mod ? st.mute_reason : null } : null,
    user: { ...um[u.username], status: st?.status || '', bio: st?.bio || '', website: st?.website || '', location: st?.location || '', cover: st?.cover || '', accent: st?.accent || '', followers: fl.followers, following: fl.following, i_follow: fl.iFollow, suspended: suspendedNow(st) ? { until: st.suspended_until, reason: mod ? st.suspend_reason : null } : null, badges: bd }, stats: { discussions: dc.count || 0, posts: pc.count || 0, likes: likesRecv },
    posts: myPosts.filter(p => { const d = dmap.get(p.discussion_id); return d && !d.is_hidden && d.is_approved && (d.tag_ids || []).every(x => vis.has(x) || !tags.find(y => y.id === x)); }).map(p => ({ id: p.id, discussion_id: p.discussion_id, number: p.number, title: dmap.get(p.discussion_id).title, content: p.content.slice(0, 280), created_at: p.created_at })),
    discussions: (dr.data || []).filter(d => (d.tag_ids || []).every(x => vis.has(x) || !tags.find(y => y.id === x))).map(d => discView(d, mod)), self: !!me && String(me.id) === uid });
}

// Fitur 15: ikuti profil. Dipakai juga oleh userProfile.
export async function followInfo(sb, uid, meId) {
  try {
    const [a, b, c] = await Promise.all([
      sb.from('forum_user_follows').select('follower_id', { count: 'exact', head: true }).eq('followed_id', uid),
      sb.from('forum_user_follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', uid),
      meId ? sb.from('forum_user_follows').select('followed_id').eq('follower_id', meId).eq('followed_id', uid).maybeSingle() : Promise.resolve({ data: null })]);
    return { followers: a.count || 0, following: b.count || 0, iFollow: !!c.data };
  } catch { return { followers: 0, following: 0, iFollow: false }; }
}

// Fitur 14: jawaban terbaik. Penulis diskusi atau moderator bisa menandai satu balasan (per diskusi).
export async function bestAnswer(req, body, sb) {
  const { u, perms } = await need(req, body, sb, null, { write: false });
  const p = await postFor(sb, body.post_id);
  if (p.is_hidden || !p.is_approved) throw new ApiError(404, 'NOT_FOUND', 'Post tidak ditemukan.');
  const { data: d } = await sb.from('forum_discussions').select('id,user_id,title').eq('id', p.discussion_id).maybeSingle();
  if (!d) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  if (String(d.user_id) !== String(u.id) && !isMod(perms)) throw new ApiError(403, 'FORBIDDEN', 'Hanya penulis diskusi atau moderator yang bisa menandai jawaban terbaik.');
  if (p.number === 1) throw new ApiError(400, 'VALIDATION', 'Postingan utama tidak bisa dijadikan jawaban terbaik.');
  const on = body.on !== false;
  if (on) must(await sb.from('forum_posts').update({ is_best: false }).eq('discussion_id', d.id));
  must(await sb.from('forum_posts').update({ is_best: on }).eq('id', p.id));
  if (on && String(p.user_id) !== String(u.id)) await notify(sb, [{ user_id: String(p.user_id), type: 'best', from_user: u.username, discussion_id: d.id, post_id: p.id, post_number: p.number, title: d.title }]);
  return ok({ post_id: p.id, best: on });
}

// Fitur 17: papan peringkat kontributor (jumlah postingan yang tampil, per periode).
export async function leaderboard(req, body, sb) {
  const period = ['week', 'month', 'all'].includes(body.period) ? body.period : 'week';
  const days = { week: 7, month: 30, all: null }[period];
  let q = sb.from('forum_posts').select('username,user_id,created_at').eq('is_approved', true).eq('is_hidden', false).eq('is_ai', false).limit(5000);
  if (days) q = q.gte('created_at', new Date(Date.now() - days * 86400000).toISOString());
  const { data } = await q;
  const tally = new Map();
  (data || []).forEach(r => { if (!r.username) return; const t = tally.get(r.username) || { username: r.username, posts: 0 }; t.posts++; tally.set(r.username, t); });
  const top = [...tally.values()].sort((a, b) => b.posts - a.posts).slice(0, 10);
  return ok({ period, rows: top, users: await userMap(sb, top.map(r => r.username)) });
}

export async function members(req, body, sb) {
  const page = Math.max(1, +body.page || 1), qs = cleanStr(body.q, 40).replace(/[%_,()*\\]/g, ' ').trim();
  let q = sb.from('user_accounts').select('id,username,role,verified,created_at');
  if (qs) q = q.ilike('username', `%${qs}%`);
  const sort = body.sort === 'name' ? ['username', true] : body.sort === 'oldest' ? ['created_at', true] : ['created_at', false];
  const rows = must(await q.order(sort[0], { ascending: sort[1] }).range((page - 1) * 40, page * 40));
  const um = await userMap(sb, rows.slice(0, 40).map(r => r.username));
  return ok({ members: rows.slice(0, 40).map(r => um[r.username] || { username: r.username, role: r.role, verified: !!r.verified, joined: r.created_at, groups: [] }), page, more: rows.length > 40 });
}

/* ---------------- ANGGOTA ---------------- */
export async function create(req, body, sb) {
  const { u, perms, st } = await need(req, body, sb, 'discussion.start'); const set = await settings(sb); muteGuard(st, 'topics', u); await rateGuard(sb, u, set);
  const title = cleanStr(body.title, 140).replace(/\s+/g, ' ');
  if (title.length < 3) throw new ApiError(400, 'VALIDATION', 'Judul minimal 3 karakter.');
  const content = cleanContent(body.content, 3);
  const tags = await tagsAll(sb);
  const ids = [...new Set((Array.isArray(body.tags) ? body.tags : []).map(t => cleanStr(t, 40)))].slice(0, 3);
  if (!ids.length) throw new ApiError(400, 'VALIDATION', 'Pilih minimal satu tag.');
  for (const t of ids) { const tg = tags.find(x => x.id === t); if (!tg) throw new ApiError(400, 'VALIDATION', 'Tag tidak dikenal.'); if (tg.restricted && !isMod(perms)) throw new ApiError(403, 'FORBIDDEN', `Tag "${tg.name}" khusus staf.`); }
  await cooldown(sb, u, perms, set);
  if (!isMod(perms)) { wordGuard(set, title, content, body.poll?.question || '', ...(Array.isArray(body.poll?.options) ? body.poll.options : [])); await dupGuard(sb, u, content); }
  let poll = null;
  if (body.poll && set.polls) {
    const opts = (Array.isArray(body.poll.options) ? body.poll.options : []).map(o => cleanStr(o, 80)).filter(Boolean).slice(0, 10);
    const qn = cleanStr(body.poll.question, 140);
    if (qn.length < 3 || opts.length < 2) throw new ApiError(400, 'VALIDATION', 'Polling butuh pertanyaan dan minimal 2 opsi.');
    const ends = body.poll.ends ? new Date(body.poll.ends) : null;
    poll = { question: qn, multi: !!body.poll.multi, options: opts.map((t, i) => ({ id: 'o' + (i + 1), text: t })), ends: ends && !isNaN(ends) ? ends.toISOString() : null };
  }
  const approved = !(await needsApproval(sb, u, perms, set));
  const now = new Date().toISOString();
  const d = must(await sb.from('forum_discussions').insert({ title, slug: slugify(title), tag_ids: ids, user_id: String(u.id), username: u.username, created_at: now, last_post_at: now, last_username: u.username, comment_count: 0, is_approved: approved, poll }).select('*').single());
  const men = await resolveMentions(sb, content); const callsAI = mentionsOf(content).includes(AI_NAME);
  const firstPost = must(await sb.from('forum_posts').insert({ discussion_id: d.id, number: 1, user_id: String(u.id), username: u.username, content, created_at: now, is_approved: approved, mentions: [...men.map(m => m.username), ...(callsAI ? [AI_NAME] : [])] }).select('id').single());
  await indexPost(sb, firstPost.id, content).catch(() => {});
  await autoFlag(sb, firstPost.id, content);
  await sb.from('forum_follows').upsert({ user_id: String(u.id), discussion_id: d.id, state: 'follow', last_read: 1 }, { onConflict: 'user_id,discussion_id' });
  if (approved) await notify(sb, men.filter(m => String(m.id) !== String(u.id)).map(m => ({ user_id: String(m.id), type: 'mention', from_user: u.username, discussion_id: d.id, post_number: 1, title: d.title })));
  return ok({ id: d.id, slug: d.slug, approved, post_id: firstPost?.id || null, ai: approved && callsAI ? 'pending' : null });
}

export async function reply(req, body, sb) {
  const { u, perms, st } = await need(req, body, sb, 'discussion.reply'); const set = await settings(sb); muteGuard(st, 'replies', u); await rateGuard(sb, u, set);
  const did = Number(body.discussion_id); const content = cleanContent(body.content);
  const { data: d } = await sb.from('forum_discussions').select('*').eq('id', did).maybeSingle();
  if (!d || d.is_hidden) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  if (d.is_locked && !isMod(perms)) throw new ApiError(403, 'LOCKED', 'Diskusi ini dikunci.');
  await cooldown(sb, u, perms, set);
  if (!isMod(perms)) { wordGuard(set, content); await slowGuard(sb, u, set, d); await dupGuard(sb, u, content); }
  const { data: mx } = await sb.from('forum_posts').select('number').eq('discussion_id', did).order('number', { ascending: false }).limit(1);
  const number = (mx?.[0]?.number || 0) + 1; const approved = !(await needsApproval(sb, u, perms, set)); const now = new Date().toISOString();
  const men = await resolveMentions(sb, content); const callsAI = mentionsOf(content).includes(AI_NAME);
  const replyId = body.reply_to ? Number(body.reply_to) : null;
  if (body.reply_to && !replyId) throw new ApiError(400, 'VALIDATION', 'Balasan tidak valid.');
  if (replyId) {
    const { data: rp } = await sb.from('forum_posts').select('id,discussion_id,user_id,is_hidden,is_approved').eq('id', replyId).maybeSingle();
    if (!rp || String(rp.discussion_id) !== String(did) || rp.is_hidden || !rp.is_approved) throw new ApiError(400, 'VALIDATION', 'Post yang dibalas tidak ditemukan di diskusi ini.');
    const bl2 = await blocksOf(sb, u.id);
    if (bl2.iBlocked.has(String(rp.user_id)) || bl2.blockedMe.has(String(rp.user_id))) throw new ApiError(403, 'BLOCKED', 'Tidak dapat membalas post dari pengguna ini.');
  }
  const p = must(await sb.from('forum_posts').insert({ discussion_id: did, number, user_id: String(u.id), username: u.username, content, created_at: now, is_approved: approved, reply_to_id: replyId, mentions: [...men.map(m => m.username), ...(callsAI ? [AI_NAME] : [])] }).select('id,number').single());
  await indexPost(sb, p.id, content).catch(() => {});
  await autoFlag(sb, p.id, content);
  if (approved) {
    await recount(sb, did);
    const { data: fol } = await sb.from('forum_follows').select('user_id').eq('discussion_id', did).eq('state', 'follow');
    const notified = new Set();
    const rows = [];
    men.forEach(m => { if (String(m.id) !== String(u.id)) { notified.add(String(m.id)); rows.push({ user_id: String(m.id), type: 'mention', from_user: u.username, discussion_id: did, post_id: p.id, post_number: number, title: d.title }); } });
    [...(fol || []).map(f => f.user_id), String(d.user_id)].forEach(uid => { if (String(uid) !== String(u.id) && !notified.has(String(uid))) { notified.add(String(uid)); rows.push({ user_id: String(uid), type: 'reply', from_user: u.username, discussion_id: did, post_id: p.id, post_number: number, title: d.title }); } });
    const { data: ign } = await sb.from('forum_follows').select('user_id').eq('discussion_id', did).eq('state', 'ignore');
    const ignSet = new Set((ign || []).map(x => String(x.user_id)));
    await notify(sb, rows.filter(r => !ignSet.has(r.user_id)));
  }
  const { data: f } = await sb.from('forum_follows').select('state').eq('user_id', String(u.id)).eq('discussion_id', did).maybeSingle();
  await sb.from('forum_follows').upsert({ user_id: String(u.id), discussion_id: did, state: f?.state && f.state !== 'none' ? f.state : 'follow', last_read: number }, { onConflict: 'user_id,discussion_id' });
  return ok({ post_id: p.id, number, approved, ai: approved && callsAI ? 'pending' : null });
}

async function postFor(sb, id) { const { data } = await sb.from('forum_posts').select('*').eq('id', Number(id)).maybeSingle(); if (!data) throw new ApiError(404, 'NOT_FOUND', 'Post tidak ditemukan.'); return data; }
export async function editPost(req, body, sb) {
  const { u, perms } = await need(req, body, sb, null); const set = await settings(sb); const p = await postFor(sb, body.post_id);
  const own = String(p.user_id) === String(u.id);
  if (!(isMod(perms) || (own && can(perms, 'post.edit_own')))) throw new ApiError(403, 'FORBIDDEN', 'Anda tidak bisa mengedit post ini.');
  if (own && !isMod(perms) && set.edit_window_min && Date.now() - Date.parse(p.created_at) > set.edit_window_min * 60000) throw new ApiError(403, 'EXPIRED', `Batas waktu edit ${set.edit_window_min} menit sudah lewat.`);
  const content = cleanContent(body.content);
  if (!isMod(perms)) wordGuard(set, content);
  must(await sb.from('forum_posts').update({ content, edited_at: new Date().toISOString(), edited_by: u.username }).eq('id', p.id));
  return ok({ id: p.id });
}
export async function hidePost(req, body, sb) {
  const { u, perms } = await need(req, body, sb, null); const p = await postFor(sb, body.post_id); const hide = body.hidden !== false;
  const own = String(p.user_id) === String(u.id);
  if (!(isMod(perms) || (own && can(perms, 'post.edit_own') && hide))) throw new ApiError(403, 'FORBIDDEN', 'Anda tidak bisa mengubah post ini.');
  if (p.number === 1) throw new ApiError(400, 'VALIDATION', 'Post pertama tidak dapat disembunyikan; sembunyikan diskusinya.');
  must(await sb.from('forum_posts').update({ is_hidden: hide, hidden_by: hide ? u.username : null }).eq('id', p.id));
  await recount(sb, p.discussion_id);
  return ok({ id: p.id, hidden: hide });
}
export async function like(req, body, sb) {
  const { u } = await need(req, body, sb, 'post.like'); const p = await postFor(sb, body.post_id); const on = body.on !== false;
  if (on) {
    const { error } = await sb.from('forum_likes').upsert({ post_id: p.id, user_id: String(u.id) }, { onConflict: 'post_id,user_id' }); if (error) throw dbErr(error);
    if (String(p.user_id) !== String(u.id)) { const { data: ex } = await sb.from('forum_notifications').select('id').eq('user_id', String(p.user_id)).eq('type', 'like').eq('post_id', p.id).eq('from_user', u.username).limit(1); if (!ex?.length) { const { data: d } = await sb.from('forum_discussions').select('title').eq('id', p.discussion_id).maybeSingle(); await notify(sb, [{ user_id: String(p.user_id), type: 'like', from_user: u.username, discussion_id: p.discussion_id, post_id: p.id, post_number: p.number, title: d?.title }]); } }
  } else await sb.from('forum_likes').delete().eq('post_id', p.id).eq('user_id', String(u.id));
  return ok({ id: p.id, liked: on });
}
export async function react(req, body, sb) {
  const { u } = await need(req, body, sb, 'post.react'); const set = await settings(sb); if (!set.reactions) throw new ApiError(403, 'DISABLED', 'Reaksi dinonaktifkan.');
  const p = await postFor(sb, body.post_id); const e = body.emoji;
  if (!e) await sb.from('forum_reactions').delete().eq('post_id', p.id).eq('user_id', String(u.id));
  else { if (!EMOJI.includes(e)) throw new ApiError(400, 'VALIDATION', 'Reaksi tidak tersedia.'); must(await sb.from('forum_reactions').upsert({ post_id: p.id, user_id: String(u.id), emoji: e }, { onConflict: 'post_id,user_id' })); }
  return ok({ id: p.id, emoji: e || null });
}
export async function follow(req, body, sb) {
  const { u } = await need(req, body, sb, null, { write: false }); const st = ['follow', 'ignore', 'none'].includes(body.state) ? body.state : 'none';
  const did = Number(body.discussion_id); const { data: f } = await sb.from('forum_follows').select('last_read').eq('user_id', String(u.id)).eq('discussion_id', did).maybeSingle();
  must(await sb.from('forum_follows').upsert({ user_id: String(u.id), discussion_id: did, state: st, last_read: f?.last_read || 0 }, { onConflict: 'user_id,discussion_id' }));
  return ok({ state: st });
}
export async function markAllRead(req, body, sb) {
  const { u } = await need(req, body, sb, null, { write: false });
  const { data } = await sb.from('forum_discussions').select('id,comment_count').eq('is_hidden', false).eq('is_approved', true).order('last_post_at', { ascending: false }).limit(200);
  const { data: fs } = await sb.from('forum_follows').select('discussion_id,state').eq('user_id', String(u.id));
  const sm = new Map((fs || []).map(f => [f.discussion_id, f.state]));
  if ((data || []).length) must(await sb.from('forum_follows').upsert(data.map(d => ({ user_id: String(u.id), discussion_id: d.id, state: sm.get(d.id) || 'none', last_read: d.comment_count + 1 })), { onConflict: 'user_id,discussion_id' }));
  return ok({});
}
export async function vote(req, body, sb) {
  const { u } = await need(req, body, sb, 'poll.vote'); const did = Number(body.discussion_id);
  const { data: d } = await sb.from('forum_discussions').select('poll,is_locked,is_hidden').eq('id', did).maybeSingle();
  if (!d?.poll || d.is_hidden) throw new ApiError(404, 'NOT_FOUND', 'Polling tidak ditemukan.');
  if (d.poll.ends && Date.parse(d.poll.ends) < Date.now()) throw new ApiError(400, 'CLOSED', 'Polling sudah ditutup.');
  const valid = new Set((d.poll.options || []).map(o => o.id)); let ids = [...new Set((Array.isArray(body.option_ids) ? body.option_ids : []).map(String))].filter(x => valid.has(x));
  if (!d.poll.multi) ids = ids.slice(0, 1);
  await sb.from('forum_poll_votes').delete().eq('discussion_id', did).eq('user_id', String(u.id));
  if (ids.length) must(await sb.from('forum_poll_votes').insert(ids.map(o => ({ discussion_id: did, user_id: String(u.id), option_id: o }))));
  return ok({ mine: ids });
}
export async function flag(req, body, sb) {
  const { u } = await need(req, body, sb, 'post.flag'); const p = await postFor(sb, body.post_id);
  const reason = ['spam', 'tidak-pantas', 'menyinggung', 'lainnya'].includes(body.reason) ? body.reason : 'lainnya';
  const { data: ex } = await sb.from('forum_flags').select('id').eq('post_id', p.id).eq('reporter', u.username).eq('status', 'open').limit(1);
  if (ex?.length) throw new ApiError(409, 'DUPLICATE', 'Anda sudah melaporkan post ini.');
  must(await sb.from('forum_flags').insert({ post_id: p.id, reporter: u.username, reason, detail: cleanStr(body.detail, 300) || null }));
  return ok({});
}
export async function notifs(req, body, sb) {
  const { u } = await need(req, body, sb, null, { write: false });
  const { data } = await sb.from('forum_notifications').select('*').eq('user_id', String(u.id)).order('created_at', { ascending: false }).limit(40);
  return ok({ notifications: (data || []).map(n => ({ id: n.id, type: n.type, from: n.from_user, discussion_id: n.discussion_id, post_number: n.post_number, title: n.title, read: n.is_read, created_at: n.created_at })), unread: (data || []).filter(n => !n.is_read).length , users: await userMap(sb, (data || []).map(n => n.from_user)) });
}
export async function notifRead(req, body, sb) {
  const { u } = await need(req, body, sb, null, { write: false });
  let q = sb.from('forum_notifications').update({ is_read: true }).eq('user_id', String(u.id)); if (body.id) q = q.eq('id', Number(body.id));
  await q; return ok({});
}
export async function profileSet(req, body, sb) {
  const { u } = await need(req, body, sb, null);
  const row = { user_id: String(u.id), updated_at: new Date().toISOString() };
  if (body.bio !== undefined) row.bio = cleanStr(body.bio, 300);
  if (body.location !== undefined) row.location = cleanStr(body.location, 60);
  if (body.website !== undefined) { const w = cleanStr(body.website, 120); if (w && !/^https?:\/\/[^\s<>"']+$/i.test(w)) throw new ApiError(400, 'VALIDATION', 'Website harus diawali http:// atau https://'); row.website = w; }
  if (body.accent !== undefined) { const a = cleanStr(body.accent, 9); if (a && !/^#[0-9a-fA-F]{6}$/.test(a)) throw new ApiError(400, 'VALIDATION', 'Warna aksen tidak valid.'); row.accent = a; }
  if (body.notif_prefs !== undefined) {
    const keys = ['mention', 'like', 'reply', 'follow', 'approved'];
    row.notif_prefs = Object.fromEntries(keys.map(k => [k, !(body.notif_prefs && body.notif_prefs[k] === false)]));
  }
  if (body.status !== undefined) row.status = cleanStr(body.status, 60);
  if (body.cover !== undefined) { const c = cleanStr(body.cover, 9); if (c && !/^#[0-9a-fA-F]{6}$/.test(c)) throw new ApiError(400, 'VALIDATION', 'Warna sampul tidak valid.'); row.cover = c; }
  must(await sb.from('forum_user_state').upsert(row, { onConflict: 'user_id' }));
  return ok({});
}

/* ---------------- MODERASI ---------------- */
export async function mod(req, body, sb) {
  const { u, perms } = await need(req, body, sb, 'discussion.moderate'); const did = Number(body.discussion_id);
  const { data: d } = await sb.from('forum_discussions').select('*').eq('id', did).maybeSingle(); if (!d) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  const op = String(body.op); let upd = {};
  if (op === 'sticky' || op === 'unsticky') upd.is_sticky = op === 'sticky';
  else if (op === 'lock' || op === 'unlock') upd.is_locked = op === 'lock';
  else if (op === 'hide' || op === 'unhide') upd.is_hidden = op === 'hide';
  else if (op === 'approve') { upd.is_approved = true; await sb.from('forum_posts').update({ is_approved: true }).eq('discussion_id', did).eq('number', 1); }
  else if (op === 'rename') { const t = cleanStr(body.title, 140); if (t.length < 3) throw new ApiError(400, 'VALIDATION', 'Judul minimal 3 karakter.'); upd.title = t; upd.slug = slugify(t); }
  else if (op === 'tags') { const tags = await tagsAll(sb); const ids = [...new Set((body.tags || []).map(String))].filter(t => tags.some(x => x.id === t)).slice(0, 3); if (!ids.length) throw new ApiError(400, 'VALIDATION', 'Pilih minimal satu tag.'); upd.tag_ids = ids; }
  else if (op === 'merge') {
    // Fitur 8: gabungkan diskusi duplikat ke diskusi lain. Post dipindah & diberi nomor baru; sumber disembunyikan.
    const into = Number(body.into_id); if (!into || into === did) throw new ApiError(400, 'VALIDATION', 'Pilih diskusi tujuan yang berbeda.');
    const { data: t } = await sb.from('forum_discussions').select('id,title').eq('id', into).maybeSingle(); if (!t) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tujuan tidak ditemukan.');
    const { data: last } = await sb.from('forum_posts').select('number').eq('discussion_id', into).order('number', { ascending: false }).limit(1);
    let n = (last?.[0]?.number || 0);
    const { data: src } = await sb.from('forum_posts').select('id').eq('discussion_id', did).order('number', { ascending: true });
    for (const p of src || []) { n++; must(await sb.from('forum_posts').update({ discussion_id: into, number: n }).eq('id', p.id)); }
    await recount(sb, into);
    upd.is_hidden = true; upd.merged_into = into;
    await auditLog(sb, req, u, 'forum_merge', String(did), { into });
  }
  else if (op === 'delete') { if (roleOf(u) !== 'developer' && !perms.has('*')) throw new ApiError(403, 'FORBIDDEN', 'Hapus permanen hanya developer.'); must(await sb.from('forum_discussions').delete().eq('id', did)); await auditLog(sb, req, u, 'forum_delete_discussion', String(did), { title: d.title }); return ok({ deleted: true }); }
  else throw new ApiError(400, 'VALIDATION', 'Operasi tidak dikenal.');
  must(await sb.from('forum_discussions').update(upd).eq('id', did));
  if (op === 'approve') { await recount(sb, did); await notify(sb, [{ user_id: String(d.user_id), type: 'approved', from_user: u.username, discussion_id: did, post_number: 1, title: d.title }]); }
  await auditLog(sb, req, u, 'forum_mod_' + op, String(did), { title: d.title });
  return ok({ id: did, op });
}
export async function approvePost(req, body, sb) {
  const { u } = await need(req, body, sb, 'post.approve'); const p = await postFor(sb, body.post_id); const approve = body.approve !== false;
  if (approve) { must(await sb.from('forum_posts').update({ is_approved: true }).eq('id', p.id)); await recount(sb, p.discussion_id); const { data: d } = await sb.from('forum_discussions').select('title').eq('id', p.discussion_id).maybeSingle(); await notify(sb, [{ user_id: String(p.user_id), type: 'approved', from_user: u.username, discussion_id: p.discussion_id, post_id: p.id, post_number: p.number, title: d?.title }]); }
  else must(await sb.from('forum_posts').update({ is_hidden: true, hidden_by: u.username, is_approved: true }).eq('id', p.id));
  await auditLog(sb, req, u, approve ? 'forum_approve_post' : 'forum_reject_post', String(p.id), {});
  return ok({ id: p.id });
}
/** Ikuti / berhenti mengikuti tag forum. */
export async function tagFollowSet(req, body, sb) {
  const u = await reqUser(req, body, sb);
  const tid = String(body.tag_id || '').slice(0, 20);
  if (!tid) throw new ApiError(400, 'VALIDATION', 'Tag tidak valid.');
  const tags = await tagsAll(sb);
  const t = tags.find(x => String(x.id) === tid);
  if (!t) throw new ApiError(404, 'NOT_FOUND', 'Tag tidak ditemukan.');
  const perms = await permsOf(sb, u);
  if (!canSeeTags([t], perms).has(t.id)) throw new ApiError(404, 'NOT_FOUND', 'Tag tidak ditemukan.');
  if (body.on === false) must(await sb.from('forum_tag_follows').delete().eq('user_id', String(u.id)).eq('tag_id', tid));
  else must(await sb.from('forum_tag_follows').upsert({ user_id: String(u.id), tag_id: tid }, { onConflict: 'user_id,tag_id' }));
  return ok({ tag_id: tid, following: body.on !== false });
}

/** Umpan di dalam aplikasi: diskusi 7 hari terakhir dari tag yang diikuti dan masih terlihat oleh pengguna. */
export async function tagFeed(req, body, sb) {
  const u = await reqUser(req, body, sb);
  const { data: fol } = await sb.from('forum_tag_follows').select('tag_id').eq('user_id', String(u.id));
  const following = (fol || []).map(x => String(x.tag_id));
  if (!following.length) return ok({ following, items: [] });
  const perms = await permsOf(sb, u);
  const tags = await tagsAll(sb), vis = canSeeTags(tags, perms);
  const allowed = new Set(following.filter(t => vis.has(Number(t)) || vis.has(t)).map(String));
  if (!allowed.size) return ok({ following, items: [] });
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: ds } = await sb.from('forum_discussions').select('id,title,slug,tag_ids,created_at,comment_count,is_hidden,is_approved')
    .eq('is_hidden', false).eq('is_approved', true).gte('created_at', since).order('created_at', { ascending: false }).limit(200);
  const items = (ds || []).filter(d => (d.tag_ids || []).some(t => allowed.has(String(t))))
    .slice(0, 20).map(d => ({ id: d.id, title: d.title, slug: d.slug, replies: d.comment_count || 0, created_at: d.created_at }));
  return ok({ following, items });
}

/** Diskusi terkait (item algoritma): kemiripan makna judul diskusi dengan post lain, tanpa diskusi yang sama, disembunyikan, atau tidak terlihat. */
export async function related(req, body, sb) {
  const id = Number(body.id); if (!id) return ok({ items: [] });
  const u = await optUser(req, body, sb); const perms = await permsOf(sb, u);
  const { data: d } = await sb.from('forum_discussions').select('id,title,is_hidden,is_approved').eq('id', id).maybeSingle();
  if (!d || d.is_hidden || !d.is_approved) return ok({ items: [] });
  if (!(await semanticAllowed(req, sb))) return ok({ items: [] });
  const v = await embedText(String(d.title).slice(0, 300), 'RETRIEVAL_QUERY');
  const hits = await matchPosts(sb, v, 20, 0.66);
  const other = [...new Set(hits.map(h => Number(h.discussion_id)).filter(x => x !== id))].slice(0, 12);
  if (!other.length) return ok({ items: [] });
  const { data: ds } = await sb.from('forum_discussions').select('id,title,slug,tag_ids,is_hidden,is_approved').in('id', other);
  const tags = await tagsAll(sb), vis = canSeeTags(tags, perms);
  const items = (ds || []).filter(x => !x.is_hidden && x.is_approved && (x.tag_ids || []).every(t => vis.has(t) || !tags.find(y => y.id === t)))
    .sort((a, b) => other.indexOf(a.id) - other.indexOf(b.id)).slice(0, 3).map(x => ({ id: x.id, title: x.title, slug: x.slug }));
  return ok({ items });
}
/** Ringkasan thread panjang (AI). Hanya untuk user yang login, dibatasi 10 permintaan per jam per akun. */
export async function threadSummary(req, body, sb) {
  const u = await optUser(req, body, sb);
  if (!u) throw new ApiError(401, 'AUTH_REQUIRED', 'Masuk untuk membuat ringkasan.');
  await enforceLimit(sb, 'thread_sum', String(u.id), 10, 3600, 'Batas ringkasan tercapai. Coba lagi nanti.');
  const id = Number(body.id); if (!id) throw new ApiError(400, 'VALIDATION', 'ID diskusi tidak valid.');
  const perms = await permsOf(sb, u); const mod = isMod(perms);
  const { data: d } = await sb.from('forum_discussions').select('id,title,tag_ids,is_hidden,is_approved').eq('id', id).maybeSingle();
  if (!d || (!mod && (d.is_hidden || !d.is_approved))) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  const tags = await tagsAll(sb), vis = canSeeTags(tags, perms);
  if (!mod && !(d.tag_ids || []).every(x => vis.has(x) || !tags.find(y => y.id === x))) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
  const { data: posts } = await sb.from('forum_posts').select('number,username,content').eq('discussion_id', id).eq('is_hidden', false).eq('is_approved', true).order('number', { ascending: true }).limit(60);
  const history = (posts || []).map(p => ({ number: p.number, user: p.username, text: p.content }));
  if (history.length < 3) throw new ApiError(400, 'TOO_SHORT', 'Diskusi ini belum cukup panjang untuk diringkas.');
  const summary = await askAI({ title: d.title, history, asker: u.username, question: 'Buat ringkasan singkat 3-5 poin: inti pertanyaan, jawaban yang sudah disepakati, dan yang belum terjawab. Sebutkan nomor post sebagai sumber.', mode: 'summary', lang: 'Indonesia' });
  if (!summary) throw new ApiError(503, 'AI_UNAVAILABLE', 'Ringkasan belum tersedia saat ini.');
  return ok({ summary: String(summary).slice(0, 2000) });
}
/** Pertanyaan yang belum dijawab (30 hari terakhir, paling banyak dilihat): bahan panduan baru untuk moderator. */
export async function unansweredList(req, body, sb) {
  await need(req, body, sb, 'discussion.moderate', { write: false });
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data } = await sb.from('forum_discussions').select('id,title,slug,view_count,created_at,comment_count').eq('comment_count', 0).eq('is_hidden', false).eq('is_approved', true).gte('created_at', since).order('view_count', { ascending: false }).limit(20);
  return ok({ items: (data || []).map(d => ({ id: d.id, title: d.title, slug: d.slug, views: d.view_count || 0, created_at: d.created_at })) });
}
export async function auditList(req, body, sb) {
  await need(req, body, sb, 'discussion.moderate', { write: false });
  // Pencarian: kata kunci (pelaku, target, aksi) dan tanggal mulai; karakter sintaks filter dibuang.
  const q = cleanStr(body.q, 60).replace(/[%_,()*\\"']/g, ' ').trim();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(body.from || '')) ? body.from : null;
  let qb = sb.from('audit_log').select('created_at,actor,actor_role,action,target,detail').ilike('action', 'forum_%');
  if (q) qb = qb.or(`actor.ilike.%${q}%,target.ilike.%${q}%,action.ilike.%${q}%`);
  if (from) qb = qb.gte('created_at', from + 'T00:00:00+07:00');
  const { data } = await qb.order('created_at', { ascending: false }).limit(100);
  // Alamat IP tidak dikirim; isi pengaturan (termasuk daftar kata) tidak ditampilkan.
  return ok({ entries: (data || []).map(e => ({ at: e.created_at, actor: e.actor, role: e.actor_role, action: e.action.replace(/^forum_/, ''), target: e.target, note: e.action === 'forum_settings' ? '' : String(e.detail?.title || e.detail?.reason || e.detail?.name || '').slice(0, 140) })) });
}
export async function flagsList(req, body, sb) {
  await need(req, body, sb, 'flag.view', { write: false });
  const { data } = await sb.from('forum_flags').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(100);
  const fl = data || []; const posts = new Map();
  if (fl.length) { const { data: ps } = await sb.from('forum_posts').select('id,discussion_id,number,username,content,is_hidden').in('id', fl.map(f => f.post_id)); (ps || []).forEach(p => posts.set(p.id, p)); }
  const dm = new Map(); const dids = [...new Set([...posts.values()].map(p => p.discussion_id))];
  if (dids.length) { const { data: ds } = await sb.from('forum_discussions').select('id,title').in('id', dids); (ds || []).forEach(d => dm.set(d.id, d.title)); }
  return ok({ flags: fl.map(f => { const p = posts.get(f.post_id); return { id: f.id, reason: f.reason, detail: f.detail, reporter: f.reporter, created_at: f.created_at, post: p ? { id: p.id, discussion_id: p.discussion_id, number: p.number, user: p.username, content: p.content.slice(0, 300), hidden: p.is_hidden, title: dm.get(p.discussion_id) } : null }; }) });
}
export async function flagResolve(req, body, sb) {
  const { u } = await need(req, body, sb, 'flag.view'); const id = Number(body.id);
  const { data: f } = await sb.from('forum_flags').select('*').eq('id', id).maybeSingle(); if (!f) throw new ApiError(404, 'NOT_FOUND', 'Laporan tidak ditemukan.');
  if (body.resolution === 'hide') { await sb.from('forum_posts').update({ is_hidden: true, hidden_by: u.username }).eq('id', f.post_id).gt('number', 1); const p = await postFor(sb, f.post_id); await recount(sb, p.discussion_id); }
  await sb.from('forum_flags').update({ status: 'resolved', resolved_by: u.username }).eq('post_id', f.post_id).eq('status', 'open');
  await auditLog(sb, req, u, 'forum_flag_' + (body.resolution === 'hide' ? 'hide' : 'dismiss'), String(f.post_id), {});
  return ok({});
}
export async function pendingList(req, body, sb) {
  await need(req, body, sb, 'post.approve', { write: false });
  const { data } = await sb.from('forum_posts').select('id,discussion_id,number,username,content,created_at').eq('is_approved', false).eq('is_hidden', false).order('created_at', { ascending: true }).limit(100);
  const ps = data || []; const dm = new Map();
  if (ps.length) { const { data: ds } = await sb.from('forum_discussions').select('id,title').in('id', [...new Set(ps.map(p => p.discussion_id))]); (ds || []).forEach(d => dm.set(d.id, d.title)); }
  return ok({ posts: ps.map(p => ({ ...p, content: p.content.slice(0, 400), title: dm.get(p.discussion_id) })) });
}
export async function suspend(req, body, sb) {
  const { u } = await need(req, body, sb, 'user.suspend'); const name = cleanStr(body.username, 40);
  const { data: t } = await sb.from('user_accounts').select('id,username,role').ilike('username', name).maybeSingle(); if (!t) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (['admin', 'developer'].includes(roleOf(t)) || String(t.id) === String(u.id)) throw new ApiError(403, 'FORBIDDEN', 'Akun ini tidak dapat ditangguhkan.');
  const days = body.days === null || body.days === 0 || body.days === '0' ? 0 : Math.min(3650, Math.max(1, +body.days || 0));
  const until = days ? new Date(Date.now() + days * 864e5).toISOString() : null;
  must(await sb.from('forum_user_state').upsert({ user_id: String(t.id), suspended_until: until, suspend_reason: days ? cleanStr(body.reason, 200) : null, suspended_by: days ? u.username : null, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
  await auditLog(sb, req, u, days ? 'forum_suspend' : 'forum_unsuspend', t.username, { days, reason: cleanStr(body.reason, 200) });
  return ok({ username: t.username, until });
}

/* ---------------- ADMIN FORUM (developer) ---------------- */
const adminOnly = async (req, body, sb) => { const u = await reqUser(req, body, sb); if (roleOf(u) !== 'developer') throw new ApiError(403, 'FORBIDDEN', 'Hanya developer yang dapat mengelola pengaturan forum.'); return u; };
export async function tagSave(req, body, sb) {
  const u = await adminOnly(req, body, sb);
  const id = cleanStr(body.id, 30).toLowerCase(); if (!/^[a-z0-9-]{2,30}$/.test(id)) throw new ApiError(400, 'VALIDATION', 'ID tag 2–30 karakter: huruf kecil, angka, -.');
  const name = cleanStr(body.name, 40); if (name.length < 2) throw new ApiError(400, 'VALIDATION', 'Nama tag minimal 2 karakter.');
  const color = /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : '#6366f1';
  const parent = body.parent && body.parent !== id ? cleanStr(body.parent, 30) : null;
  must(await sb.from('forum_tags').upsert({ id, name, description: cleanStr(body.description, 200), color, icon: cleanStr(body.icon, 8) || '💬', position: Math.max(0, Math.min(999, +body.position || 0)), parent, restricted: body.restricted === true }, { onConflict: 'id' }));
  await auditLog(sb, req, u, 'forum_tag_save', id, { name }); return ok({ id });
}
export async function tagDelete(req, body, sb) {
  const u = await adminOnly(req, body, sb); const id = cleanStr(body.id, 30);
  const { count } = await sb.from('forum_discussions').select('id', { count: 'exact', head: true }).contains('tag_ids', [id]);
  if (count) throw new ApiError(409, 'IN_USE', `Tag dipakai ${count} diskusi. Pindahkan dulu diskusinya.`);
  must(await sb.from('forum_tags').delete().eq('id', id)); await auditLog(sb, req, u, 'forum_tag_delete', id); return ok({ id });
}
export async function groupsGet(req, body, sb) {
  await adminOnly(req, body, sb);
  const [g, ug] = await Promise.all([sb.from('forum_groups').select('*'), sb.from('forum_user_groups').select('user_id,group_id')]);
  const rows = ug.data || []; const ids = [...new Set(rows.map(r => r.user_id))];
  const { data: us } = ids.length ? await sb.from('user_accounts').select('id,username').in('id', ids) : { data: [] };
  const um = new Map((us || []).map(x => [String(x.id), x.username]));
  return ok({ groups: (g.data || []).map(x => ({ ...x, members: rows.filter(r => r.group_id === x.id).map(r => um.get(String(r.user_id))).filter(Boolean) })), perms: ALL_PERMS });
}
export async function groupSave(req, body, sb) {
  const u = await adminOnly(req, body, sb); const id = cleanStr(body.id, 30).toLowerCase(); if (!/^[a-z0-9-]{2,30}$/.test(id)) throw new ApiError(400, 'VALIDATION', 'ID grup 2–30 karakter: huruf kecil, angka, -.');
  const name = cleanStr(body.name, 40); if (name.length < 2) throw new ApiError(400, 'VALIDATION', 'Nama grup minimal 2 karakter.');
  const perms = [...new Set((Array.isArray(body.perms) ? body.perms : []).filter(p => ALL_PERMS[p]))];
  must(await sb.from('forum_groups').upsert({ id, name, color: /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : '#6366f1', icon: cleanStr(body.icon, 8) || '👥', perms }, { onConflict: 'id' }));
  await auditLog(sb, req, u, 'forum_group_save', id, { perms }); return ok({ id });
}
export async function groupDelete(req, body, sb) {
  const u = await adminOnly(req, body, sb); const id = cleanStr(body.id, 30); const { data: g } = await sb.from('forum_groups').select('built_in').eq('id', id).maybeSingle();
  if (!g) throw new ApiError(404, 'NOT_FOUND', 'Grup tidak ditemukan.'); if (g.built_in) throw new ApiError(400, 'VALIDATION', 'Grup bawaan tidak bisa dihapus.');
  must(await sb.from('forum_groups').delete().eq('id', id)); await auditLog(sb, req, u, 'forum_group_delete', id); return ok({ id });
}
export async function memberGroup(req, body, sb) {
  const u = await adminOnly(req, body, sb); const { data: t } = await sb.from('user_accounts').select('id,username').ilike('username', cleanStr(body.username, 40)).maybeSingle();
  if (!t) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.'); const gid = cleanStr(body.group_id, 30);
  if (gid === 'member') throw new ApiError(400, 'VALIDATION', 'Semua pengguna otomatis anggota.');
  const { data: g } = await sb.from('forum_groups').select('id').eq('id', gid).maybeSingle(); if (!g) throw new ApiError(404, 'NOT_FOUND', 'Grup tidak ditemukan.');
  if (body.on === false) await sb.from('forum_user_groups').delete().eq('user_id', String(t.id)).eq('group_id', gid);
  else must(await sb.from('forum_user_groups').upsert({ user_id: String(t.id), group_id: gid }, { onConflict: 'user_id,group_id' }));
  await auditLog(sb, req, u, body.on === false ? 'forum_group_remove' : 'forum_group_add', t.username, { group: gid }); return ok({});
}
export async function settingsGet(req, body, sb) { await adminOnly(req, body, sb); return ok({ settings: await settings(sb), defaults: DEFAULTS }); }
export async function settingsSet(req, body, sb) {
  const u = await adminOnly(req, body, sb); const s = body.settings || {};
  const next = {
    title: cleanStr(s.title, 60) || DEFAULTS.title, description: cleanStr(s.description, 200), welcome_title: cleanStr(s.welcome_title, 80), welcome_text: cleanStr(s.welcome_text, 300),
    approve_first_posts: Math.max(0, Math.min(20, +s.approve_first_posts || 0)), post_cooldown_sec: Math.max(0, Math.min(600, +s.post_cooldown_sec || 0)), post_rate_per_min: Number.isFinite(+s.post_rate_per_min) ? Math.max(0, Math.min(60, +s.post_rate_per_min)) : 6, ai_daily_limit: Number.isFinite(+s.ai_daily_limit) ? Math.max(0, Math.min(500, +s.ai_daily_limit)) : 30, ai_auto_post: s.ai_auto_post === 'on' ? 'on' : 'off', edit_window_min: Math.max(0, Math.min(10080, +s.edit_window_min || 0)),
    blocked_words: String(s.blocked_words || '').slice(0, 3000), slow_tags: String(s.slow_tags || '').slice(0, 1000),
    view_requires_login: s.view_requires_login === true, reactions: s.reactions !== false, polls: s.polls !== false
  };
  await setSetting(sb, 'forum_settings', next, u.username); await auditLog(sb, req, u, 'forum_settings', '', next); return ok({ settings: next });
}

/** Pencarian forum untuk asisten portal: hanya diskusi yang boleh dilihat publik. */
export async function aiSearch(req, body, sb) {
  const q = cleanStr(body.q, 80);
  if (q.length < 2) return ok({ results: [] });
  const r = await search(req, { q, nosem: true }, sb);
  const j = r.body || {};
  const posts = j.posts || [];
  const results = [];
  for (const d of (j.discussions || []).slice(0, 3)) {
    const hit = posts.find(p => String(p.discussion_id) === String(d.id));
    let text = hit ? hit.content : null;
    if (!text) {
      const { data } = await sb.from('forum_posts').select('content').eq('discussion_id', d.id).order('number', { ascending: true }).limit(1);
      text = data && data[0] ? data[0].content : '';
    }
    results.push({ title: d.title, url: `https://www.minduniverse.id/forum/post-${d.id}-${d.slug}`, excerpt: String(text || '').replace(/\s+/g, ' ').slice(0, 160) });
  }
  return ok({ results });
}

/** Penilaian jawaban MindAI: 1 = membantu, -1 = kurang tepat, 0 = batalkan. */
export async function aiFeedback(req, body, sb) {
  const u = await reqUser(req, body, sb);
  const pid = Number(body.post_id); const vote = Number(body.vote);
  if (!pid || ![1, -1, 0].includes(vote)) throw new ApiError(400, 'VALIDATION', 'Penilaian tidak valid.');
  const { data: p } = await sb.from('forum_posts').select('id,is_ai').eq('id', pid).maybeSingle();
  if (!p || !p.is_ai) throw new ApiError(404, 'NOT_FOUND', 'Jawaban MindAI tidak ditemukan.');
  if (vote === 0) must(await sb.from('forum_ai_feedback').delete().eq('post_id', pid).eq('user_id', String(u.id)));
  else must(await sb.from('forum_ai_feedback').upsert({ post_id: pid, user_id: String(u.id), vote, created_at: new Date().toISOString() }, { onConflict: 'post_id,user_id' }));
  return ok({ vote });
}


/* ---------- Beranda: Sedang hangat · Tag ramai · Pilihan developer ---------- */
const FEATURED_KEY = 'forum_featured_ids', WEEK = 7 * 86400000;
// Gambar utama: gambar pertama dari post pertama (lampiran att:ID atau URL gambar http).
function coverOf(content) {
  const t = String(content || '');
  const a = t.match(/!\[[^\]]*\]\(att:(\d+)\)/); if (a) return { att: Number(a[1]) };
  const u = t.match(/!\[[^\]]*\]\((https:\/\/[^\s)]+\.(?:png|jpe?g|gif|webp))\)/i); if (u) return { url: u[1] };
  return null;
}
async function withCovers(sb, discs) {
  const out = new Map(); if (!discs.length) return out;
  const { data } = await sb.from('forum_posts').select('discussion_id,content').in('discussion_id', discs.map(d => d.id)).eq('number', 1).eq('is_hidden', false).eq('is_approved', true);
  (data || []).forEach(p => { const c = coverOf(p.content); if (c) out.set(String(p.discussion_id), c); });
  return out;
}
export async function homeSections(req, body, sb) {
  const u = await optUser(req, body, sb); const perms = await permsOf(sb, u); const set = await settings(sb);
  if (set.view_requires_login && !u) throw new ApiError(401, 'AUTH_REQUIRED', 'Masuk untuk melihat forum.');
  const mod = isMod(perms), tags = await tagsAll(sb), visible = canSeeTags(tags, perms);
  const since = new Date(Date.now() - WEEK).toISOString();
  const base = () => sb.from('forum_discussions').select('*').eq('is_hidden', false).eq('is_approved', true);
  // 1) Sedang hangat: balasan & aktivitas 7 hari terakhir, tanpa tag terbatas yang tidak boleh dilihat.
  const hotRows = must(await base().gte('last_post_at', since).order('comment_count', { ascending: false }).limit(30));
  const hot = hotRows.filter(d => (d.tag_ids || []).every(t => visible.has(t) || !tags.find(x => x.id === t))).slice(0, 6);
  // 2) Tag yang ramai: 3 tag dengan diskusi baru terbanyak dalam 7 hari.
  const newRows = must(await sb.from('forum_discussions').select('id,tag_ids').eq('is_hidden', false).eq('is_approved', true).gte('created_at', since).limit(2000));
  const count = new Map();
  newRows.forEach(d => (d.tag_ids || []).forEach(t => { if (visible.has(t)) count.set(t, (count.get(t) || 0) + 1); }));
  const topTags = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => {
    const t = tags.find(x => x.id === id); return t ? { id: t.id, name: t.name, color: t.color, icon: t.icon, new_count: n } : null;
  }).filter(Boolean);
  const tagLists = await Promise.all(topTags.map(t => base().contains('tag_ids', [t.id]).gte('last_post_at', since).order('comment_count', { ascending: false }).limit(4)));
  const tagDiscs = tagLists.map(r => must(r));
  const hotTags = topTags.map((t, i) => ({ ...t, discussions: tagDiscs[i] }));
  // 3) Pilihan developer: daftar ID diskusi yang dipilih developer.
  const fIds = (await getSetting(sb, FEATURED_KEY, [])) || [];
  let featured = [];
  if (Array.isArray(fIds) && fIds.length) {
    const rows = must(await base().in('id', fIds.map(String)));
    const byId = new Map(rows.map(d => [String(d.id), d]));
    featured = fIds.map(id => byId.get(String(id))).filter(Boolean).filter(d => (d.tag_ids || []).every(t => visible.has(t) || !tags.find(x => x.id === t))).slice(0, 8);
  }
  const tagAll = hotTags.flatMap(t => t.discussions);
  const all = [...hot, ...featured, ...tagAll];
  const covers = await withCovers(sb, all);
  const bl = u ? await blocksOf(sb, u.id) : { iBlocked: new Set() };
  const shape = arr => arr.filter(d => !bl.iBlocked.has(String(d.user_id))).map(d => ({ ...discView(d, mod), cover: covers.get(String(d.id)) || null }));
  const hotOut = shape(hot), featOut = shape(featured), tagOut = hotTags.map(t => ({ ...t, discussions: shape(t.discussions) }));
  return ok({ hot: hotOut, trending_tags: tagOut, featured: featOut, featured_ids: (Array.isArray(fIds) ? fIds : []).map(String), users: await userMap(sb, [...hotOut, ...featOut, ...tagOut.flatMap(t => t.discussions)].flatMap(d => [d.user, d.last_user])) });
}
export async function featuredSet(req, body, sb) {
  const u = await reqUser(req, body, sb); const perms = await permsOf(sb, u);
  if (roleOf(u) !== 'developer') throw new ApiError(403, 'FORBIDDEN', 'Hanya developer yang dapat memilih postingan beranda.');
  const ids = (Array.isArray(body.ids) ? body.ids : []).map(x => String(x).replace(/[^\d]/g, '')).filter(Boolean).slice(0, 8);
  await setSetting(sb, FEATURED_KEY, ids, u.username);
  await auditLog(sb, req, u, 'forum_featured_set', 'home', { count: ids.length });
  return ok({ ids });
}

export const PUBLIC = { forum_ai_search: aiSearch, forum_leaderboard: leaderboard, forum_home: home, forum_home_sections: homeSections, forum_featured_set: featuredSet, forum_list: list, forum_get: get, forum_search: search, forum_suggest: suggest, forum_user: userProfile, forum_members: members, forum_related: related, forum_tag_follow: tagFollowSet, forum_tag_feed: tagFeed };
/** Dipanggil client setelah posting @mindai berhasil. Balasan dibuat di server (10–30 dtk). */
async function aiAnswer(req, body, sb) {
  const u = await reqUser(req, body, sb);
  const pid = Number(body.post_id);
  const { data: p } = await sb.from('forum_posts').select('id,discussion_id,user_id,content,mentions,is_hidden,is_approved,ai_done').eq('id', pid).maybeSingle();
  if (!p || String(p.user_id) !== String(u.id) || p.is_hidden || !p.is_approved) throw new ApiError(404, 'NOT_FOUND', 'Post tidak ditemukan.');
  if (!(p.mentions || []).includes(AI_NAME)) throw new ApiError(400, 'VALIDATION', 'Post ini tidak memanggil @mindai.');
  // klaim atomik: hanya satu permintaan yang boleh menjawab post ini
  const claim = await sb.from('forum_posts').update({ ai_done: true }).eq('id', pid).eq('ai_done', false).select('id');
  if (!claim.data || !claim.data.length) return ok({ ai: 'already' });
  const { data: d } = await sb.from('forum_discussions').select('*').eq('id', p.discussion_id).maybeSingle();
  if (!d) { await sb.from('forum_posts').update({ ai_done: false }).eq('id', pid); throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.'); }
  const res = await aiReply(sb, d, u, p.content, _aiFetch.impl);
  if (res !== 'ok') await sb.from('forum_posts').update({ ai_done: false }).eq('id', pid);
  return ok({ ai: res });
}

/** Postingan resmi MindAI (hanya developer). Tampil sebagai akun MindAI, tidak dihitung di papan peringkat. */
// Developer: mengisi embedding untuk postingan lama (batch kecil, bisa diulang sampai `left` = 0).
// Item 7: draf ringkasan mingguan. Hanya membuat teks; penerbitan tetap lewat tombol admin.
// Sengaja tidak memuat email, data akun, atau diskusi yang tag-nya dibatasi.
async function digest(req, body, sb) {
  const u = await reqUser(req, body, sb);
  if (!['admin', 'developer'].includes(roleOf(u))) throw new ApiError(403, 'FORBIDDEN', 'Hanya admin atau developer.');
  const since = new Date(Date.now() - 7 * 86400e3).toISOString();
  const tags = await tagsAll(sb), vis = canSeeTags(tags, new Set());
  const okTag = d => (d.tag_ids || []).every(y => vis.has(y) || !tags.find(z => z.id === y));
  const link = d => `https://www.minduniverse.id/forum/post-${d.id}-${d.slug || 'diskusi'}`;
  const { data: ds } = await sb.from('forum_discussions').select('id,title,slug,comment_count,tag_ids').eq('is_hidden', false).eq('is_approved', true).gte('last_post_at', since).order('comment_count', { ascending: false }).limit(30);
  const busy = (ds || []).filter(okTag).slice(0, 5);
  const { data: un } = await sb.from('forum_discussions').select('id,title,slug,tag_ids').eq('is_hidden', false).eq('is_approved', true).eq('comment_count', 0).gte('created_at', since).order('created_at', { ascending: false }).limit(20);
  const open = (un || []).filter(okTag).slice(0, 5);
  const { data: ps } = await sb.from('forum_posts').select('username,is_ai').eq('is_approved', true).eq('is_hidden', false).gte('created_at', since).limit(5000);
  const cnt = new Map();
  for (const p of ps || []) { if (p.is_ai || !p.username) continue; cnt.set(p.username, (cnt.get(p.username) || 0) + 1); }
  const members = [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const tgl = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' });
  const L = [];
  L.push(`Berikut rangkuman aktivitas forum selama seminggu terakhir (per ${tgl}).`, '');
  L.push('**Diskusi paling ramai**');
  L.push(...(busy.length ? busy.map(d => `- [${d.title}](${link(d)}) · ${d.comment_count || 0} balasan`) : ['- Belum ada diskusi ramai minggu ini.']));
  L.push('', '**Pertanyaan yang belum terjawab**');
  L.push(...(open.length ? open.map(d => `- [${d.title}](${link(d)})`) : ['- Semua pertanyaan minggu ini sudah mendapat balasan.']));
  L.push('', '**Anggota paling aktif**');
  L.push(...(members.length ? members.map(([n, c]) => `- @${n} · ${c} post`) : ['- Belum ada kontribusi tercatat.']));
  L.push('', 'Ada pertanyaan? Tanyakan langsung dengan @mindai di postingan Anda.');
  return ok({ title: `Ringkasan forum minggu ini (${tgl})`, text: L.join('\n'), stats: { discussions: (ds || []).length, posts: (ps || []).length } });
}
async function embedBackfill(req, body, sb) {
  const u = await reqUser(req, body, sb);
  if (roleOf(u) !== 'developer') throw new ApiError(403, 'FORBIDDEN', 'Hanya developer.');
  return ok(await backfill(sb, body.limit));
}

// MindAI otomatis membuat panduan untuk pertanyaan yang berulang dan belum terjawab.
// Syarat: fitur aktif (ai_auto_post = on), Gemini tersedia, pertanyaan mirip dari >= 3 pengguna
// dalam 7 hari, belum ada jawaban di forum, tanpa data pribadi, dan maksimal 1 postingan per 24 jam.
// Hasil selalu berupa postingan MindAI biasa; tidak ada yang dihapus atau disembunyikan.
export async function autoPostScan(sb, fetchImpl = fetch) {
  const set = await settings(sb);
  if (set.ai_auto_post !== 'on') return { skipped: 'off' };
  if (!(process.env.GEMINI_API_KEY || '').trim()) return { skipped: 'no-key' };
  const now = Date.now(), since24 = new Date(now - 86400e3).toISOString(), since7 = new Date(now - 7 * 86400e3).toISOString();
  const { data: made } = await sb.from('forum_discussions').select('id').eq('user_id', AI_UID).gte('created_at', since24).limit(2);
  if ((made || []).length) return { skipped: 'daily-limit' };
  const tags = await tagsAll(sb), vis = canSeeTags(tags, new Set());
  const okTag = d => (d.tag_ids || []).length && (d.tag_ids || []).every(y => vis.has(y));
  const { data: cands } = await sb.from('forum_discussions').select('id,title,slug,username,tag_ids,created_at').eq('is_hidden', false).eq('is_approved', true).eq('comment_count', 0).neq('user_id', AI_UID).gte('created_at', since7).order('created_at', { ascending: false }).limit(20);
  for (const c of (cands || []).filter(okTag)) {
    const { data: first } = await sb.from('forum_posts').select('content').eq('discussion_id', c.id).eq('number', 1).maybeSingle();
    const q = `${c.title}\n${first ? first.content : ''}`;
    const v = await embedText(q, 'RETRIEVAL_QUERY', fetchImpl);
    if (!v) continue;
    const similar = (await matchPosts(sb, v, 15, 0.75)).filter(r => r.created_at >= since7 && r.username !== AI_NAME);
    const clusterIds = new Set([c.id, ...similar.map(r => r.discussion_id)]);
    const people = new Set([c.username, ...similar.map(r => r.username)]);
    if (people.size < 3) continue;
    // Sudah terjawab? Bila ada postingan lain yang cukup mirip di luar kelompok ini, lewati.
    const covered = (await matchPosts(sb, v, 10, 0.62)).some(r => !clusterIds.has(r.discussion_id));
    if (covered) continue;
    const sample = [c.id, ...similar.map(r => r.discussion_id)].slice(0, 6);
    const { data: ps } = await sb.from('forum_posts').select('content').in('discussion_id', sample).eq('number', 1).eq('is_hidden', false);
    const texts = (ps || []).map(p => p.content);
    if (texts.some(t => triage(t))) continue; // ada data pribadi: jangan dijadikan bahan postingan
    const questions = texts.map((t, i) => `Pertanyaan ${i + 1}: ${String(t).replace(/\s+/g, ' ').slice(0, 400)}`).join('\n');
    const raw = await askAI({ title: 'Penulisan panduan otomatis', history: [], asker: AI_NAME, question: `Beberapa anggota menanyakan hal serupa dan belum ada jawaban di forum. Tulis satu panduan singkat yang menjawab pertanyaan-pertanyaan ini. Balas PERSIS dengan format:\nJUDUL: <judul singkat, maksimal 120 karakter>\nISI: <isi panduan dalam Markdown, 80-400 kata>. Jangan menyebut nama pengguna. Jika tidak yakin, tulis bagian yang belum pasti.\n\n${questions}`, mode: 'answer', lang: 'Indonesia', tags: [] }, fetchImpl);
    const clean = sanitizeAI(raw);
    const mT = clean.match(/JUDUL:\s*(.+)/i), mI = clean.match(/ISI:\s*([\s\S]+)/i);
    if (!mT || !mI) continue;
    const title = mT[1].trim().replace(/\s+/g, ' ').slice(0, 140), content = mI[1].trim();
    if (title.length < 3 || content.length < 20 || triage(content)) continue;
    const tag = (c.tag_ids || [])[0];
    const { data: dup } = await sb.from('forum_discussions').select('id').eq('user_id', AI_UID).eq('title', title).limit(1);
    if ((dup || []).length) continue;
    const at = new Date().toISOString();
    const d = must(await sb.from('forum_discussions').insert({ title, slug: slugify(title), tag_ids: [tag], user_id: AI_UID, username: AI_NAME, created_at: at, last_post_at: at, last_username: AI_NAME, comment_count: 0, is_approved: true }).select('*').single());
    const post = must(await sb.from('forum_posts').insert({ discussion_id: d.id, number: 1, user_id: AI_UID, username: AI_NAME, content, created_at: at, is_approved: true, is_ai: true, mentions: [] }).select('id').single());
    await indexPost(sb, post.id, content, fetchImpl).catch(() => {});
    await auditLog(sb, null, { username: AI_NAME, role: 'ai' }, 'forum_ai_autopost', String(d.id), { questions: clusterIds.size, people: people.size });
    return { published: d.id, slug: d.slug, title };
  }
  return { published: null };
}

async function aiPost(req, body, sb) {
  const u = await reqUser(req, body, sb);
  if (roleOf(u) !== 'developer') throw new ApiError(403, 'FORBIDDEN', 'Hanya developer.');
  const title = cleanStr(body.title, 140).replace(/\s+/g, ' ');
  if (title.length < 3) throw new ApiError(400, 'VALIDATION', 'Judul minimal 3 karakter.');
  const content = cleanContent(body.content, 20);
  const tag = cleanStr(body.tag, 40);
  const tags = await tagsAll(sb);
  if (!tags.find(t => t.id === tag)) throw new ApiError(400, 'VALIDATION', 'Tag tidak dikenal.');
  const { data: dup } = await sb.from('forum_discussions').select('id').eq('user_id', AI_UID).eq('title', title).limit(1);
  if ((dup || []).length) throw new ApiError(409, 'DUPLICATE', 'Postingan MindAI dengan judul itu sudah ada.');
  const now = new Date().toISOString();
  const d = must(await sb.from('forum_discussions').insert({ title, slug: slugify(title), tag_ids: [tag], user_id: AI_UID, username: AI_NAME, created_at: now, last_post_at: now, last_username: AI_NAME, comment_count: 0, is_approved: true }).select('*').single());
  must(await sb.from('forum_posts').insert({ discussion_id: d.id, number: 1, user_id: AI_UID, username: AI_NAME, content, created_at: now, is_approved: true, is_ai: true, mentions: [] }));
  return ok({ id: d.id, slug: d.slug });
}

export const AUTH = {
  ...forumBadgeActions(reqUser),
  forum_ai_post: aiPost, forum_ai_feedback: aiFeedback, forum_embed_backfill: embedBackfill, forum_digest: digest,
  forum_ai_reply: aiAnswer,
  forum_create: create, forum_reply: reply, forum_edit_post: editPost, forum_hide_post: hidePost, forum_like: like, forum_react: react, forum_follow: follow, forum_read_all: markAllRead,
  forum_vote: vote, forum_best_answer: bestAnswer, forum_flag: flag, forum_notifs: notifs, forum_notif_read: notifRead, forum_profile_set: profileSet, forum_mod: mod, forum_approve_post: approvePost,
  forum_audit: auditList, forum_unanswered: unansweredList, forum_thread_summary: threadSummary, forum_flags: flagsList, forum_flag_resolve: flagResolve, forum_pending: pendingList, forum_suspend: suspend, forum_tag_save: tagSave, forum_tag_delete: tagDelete,
  forum_groups: groupsGet, forum_group_save: groupSave, forum_group_delete: groupDelete, forum_member_group: memberGroup, forum_settings_get: settingsGet, forum_settings_set: settingsSet
};
export const _h = { mutedNow, reqUser, stateOf, suspendedNow, ok, must, migErr };
