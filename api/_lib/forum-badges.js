/**
 * Badge Forum — terpisah dari badge portal (badges.js). Dibuat oleh admin/developer; diberikan manual atau otomatis lewat quest.
 * Disimpan di app_settings: definisi 'forum_badge_defs', pemberian per pengguna 'forum_badges_user:<id>'.
 */
import { ApiError, cleanStr, authenticate } from './core.js';
import { getSetting, setSetting, auditLog } from './features.js';
import { isBadgeIcon as isFormIcon } from './forum-badge-icons.js';

const DEFS = 'forum_badge_defs', userKey = uid => 'forum_badges_user:' + uid;
const RARITIES = ['common', 'rare', 'epic', 'legendary'];
const ok = body => ({ status: 200, body: { success: true, ...body } });
const list = v => (Array.isArray(v) ? v : []);
const defsOf = async sb => list(await getSetting(sb, DEFS, []));
export const QUEST_METRICS = { posts: 'Jumlah post', discussions: 'Jumlah diskusi', likes: 'Suka diterima', best: 'Jawaban terbaik', age_days: 'Umur akun (hari)', guides: 'Diskusi panduan resmi', solved: 'Diskusi ditandai terjawab' };

// Baca ketat: bila gagal, kembalikan null agar pemberian yang ada tidak tertimpa daftar kosong.
async function grantsOf(sb, uid) {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', userKey(uid)).maybeSingle();
  return error ? null : list(data?.value);
}

const visible = (sb, table, uid, cols, opt) => sb.from(table).select(cols, opt).eq('user_id', uid).eq('is_hidden', false).eq('is_approved', true);
const METRIC = {
  posts: async (sb, u) => (await visible(sb, 'forum_posts', String(u.id), 'id', { count: 'exact', head: true })).count || 0,
  discussions: async (sb, u) => (await visible(sb, 'forum_discussions', String(u.id), 'id', { count: 'exact', head: true })).count || 0,
  // Suka dari diri sendiri tidak dihitung.
  likes: async (sb, u) => {
    const ids = ((await visible(sb, 'forum_posts', String(u.id), 'id').limit(500)).data || []).map(p => p.id);
    return ids.length ? (await sb.from('forum_likes').select('post_id', { count: 'exact', head: true }).in('post_id', ids).neq('user_id', String(u.id))).count || 0 : 0;
  },
  // Jawaban terbaik di diskusi milik sendiri tidak dihitung.
  best: async (sb, u) => {
    const ids = ((await visible(sb, 'forum_posts', String(u.id), 'discussion_id').eq('is_best', true).limit(500)).data || []).map(p => p.discussion_id);
    if (!ids.length) return 0;
    const ds = (await sb.from('forum_discussions').select('id,user_id').in('id', ids)).data || [];
    return ds.filter(d => String(d.user_id) !== String(u.id)).length;
  },
  age_days: async (sb, u) => { const t = Date.parse(u.created_at || ''); return t ? Math.floor((Date.now() - t) / 864e5) : 0; },
  // Diskusi milik sendiri yang diberi tag tertentu (dihitung dari data tag yang tersimpan di diskusi).
  guides: async (sb, u) => tagCount(sb, u, 'panduan-resmi'),
  solved: async (sb, u) => tagCount(sb, u, 'terjawab')
};
async function tagCount(sb, u, tagId) {
  const { data } = await visible(sb, 'forum_discussions', String(u.id), 'id,tag_ids').limit(1000);
  return (data || []).filter(d => (d.tag_ids || []).map(String).includes(tagId)).length;
}

/** Berikan badge quest yang syaratnya sudah tercapai. Sekali didapat tetap melekat; yang dicabut tidak diberikan lagi. */
async function award(sb, user, defs, grants) {
  const have = new Set(grants.map(g => g.id)), open = defs.filter(d => METRIC[d.quest?.metric] && !have.has(d.id));
  if (!open.length) return grants;
  const value = {};
  for (const m of new Set(open.map(d => d.quest.metric))) value[m] = await METRIC[m](sb, user);
  const won = open.filter(d => value[d.quest.metric] >= d.quest.min);
  if (!won.length) return grants;
  const latest = await grantsOf(sb, String(user.id)); if (!latest) return grants;
  const next = [...latest, ...won.filter(d => !latest.some(g => g.id === d.id)).map(d => ({ id: d.id, by: 'quest', at: new Date().toISOString() }))];
  await setSetting(sb, userKey(user.id), next, 'quest');
  // Item 9: beri tahu pengguna saat lencana quest baru didapat (best-effort).
  const fresh = won.filter(d => !latest.some(g => g.id === d.id));
  if (fresh.length) {
    try {
      await sb.from('forum_notifications').insert(fresh.map(d => ({ user_id: String(user.id), from_user: user.username, type: 'badge', title: d.name || 'Lencana baru', discussion_id: null, post_number: null, created_at: new Date().toISOString() })));
    } catch (e) { /* abaikan: notifikasi bukan syarat pemberian lencana */ }
  }
  return next;
}

/** Badge forum milik pengguna (quest dievaluasi dulu). Badge yang definisinya sudah dihapus tidak tampil. */
export async function forumBadgesFor(sb, user) {
  try {
    const defs = await defsOf(sb); if (!defs.length) return [];
    let grants = await grantsOf(sb, String(user.id)); if (!grants) return [];
    try { grants = await award(sb, user, defs, grants); } catch (e) { console.warn('forum quest:', e.message); }
    const byId = new Map(defs.map(d => [d.id, d]));
    return grants.filter(g => !g.revoked && byId.has(g.id)).map(g => ({ ...byId.get(g.id), auto: g.by === 'quest', note: g.note || '', at: g.at }));
  } catch (e) { console.warn('forum badge:', e.message); return []; }
}

function questOf(q) {
  if (!q || !q.metric) return null;
  if (!QUEST_METRICS[q.metric]) throw new ApiError(400, 'VALIDATION', 'Syarat quest tidak dikenal.');
  const min = Number(q.min);
  if (!Number.isInteger(min) || min < 1 || min > 100000) throw new ApiError(400, 'VALIDATION', 'Target quest harus bilangan bulat 1–100000.');
  return { metric: q.metric, min };
}

async function target(sb, body) {
  const name = cleanStr(body.username, 40);
  if (!name) throw new ApiError(400, 'VALIDATION', 'Nama pengguna wajib diisi.');
  const { data } = await sb.from('user_accounts').select('id,username,created_at').ilike('username', name.replace(/[%_\\]/g, '\\$&')).maybeSingle();
  if (!data) throw new ApiError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
  return data;
}

export function forumBadgeActions(reqUser) {
  const staff = async (req, body, sb) => {
    const u = await reqUser(req, body, sb);
    if (!['admin', 'developer'].includes(String(u.role || '').toLowerCase())) throw new ApiError(403, 'FORBIDDEN', 'Hanya admin atau developer.');
    return u;
  };
  return {
    async forum_badge_catalog(req, body, sb) { await staff(req, body, sb); return ok({ badges: await defsOf(sb), metrics: QUEST_METRICS }); },
    async forum_badge_save(req, body, sb) {
      const me = await staff(req, body, sb);
      const name = cleanStr(body.name, 40);
      if (name.length < 2) throw new ApiError(400, 'VALIDATION', 'Nama badge minimal 2 karakter.');
      const defs = await defsOf(sb); let id = cleanStr(body.id, 40);
      if (id && !defs.some(d => d.id === id)) throw new ApiError(404, 'NOT_FOUND', 'Badge tidak ditemukan.');
      if (defs.some(d => d.id !== id && d.name.toLowerCase() === name.toLowerCase())) throw new ApiError(409, 'DUPLICATE', 'Sudah ada badge dengan nama itu.');
      if (!id) {
        if (defs.length >= 60) throw new ApiError(400, 'LIMIT', 'Maksimal 60 badge forum.');
        id = 'fb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      }
      const badge = { id, name, icon: isFormIcon(body.icon) ? body.icon : (cleanStr(body.icon, 8) || '🏅'), desc: cleanStr(body.desc, 140), rarity: RARITIES.includes(body.rarity) ? body.rarity : 'common',
        quest: body.quest === undefined ? (defs.find(d => d.id === id)?.quest || null) : questOf(body.quest) };
      const i = defs.findIndex(d => d.id === id); if (i < 0) defs.push(badge); else defs[i] = badge;
      await setSetting(sb, DEFS, defs, me.username);
      await auditLog(sb, req, me, 'forum_badge_save', id, { name });
      return ok({ badge });
    },
    async forum_badge_delete(req, body, sb) {
      const me = await staff(req, body, sb); const id = cleanStr(body.id, 40);
      const defs = await defsOf(sb); const d = defs.find(x => x.id === id);
      if (!d) throw new ApiError(404, 'NOT_FOUND', 'Badge tidak ditemukan.');
      await setSetting(sb, DEFS, defs.filter(x => x.id !== id), me.username);
      await auditLog(sb, req, me, 'forum_badge_delete', id, { name: d.name });
      return ok({ id });
    },
    async forum_badge_user(req, body, sb) {
      await staff(req, body, sb); const t = await target(sb, body);
      return ok({ username: t.username, badges: await forumBadgesFor(sb, t) });
    },
    async forum_badge_give(req, body, sb) {
      const me = await staff(req, body, sb); const t = await target(sb, body); const id = cleanStr(body.badge_id, 40);
      const d = (await defsOf(sb)).find(x => x.id === id);
      if (!d) throw new ApiError(404, 'NOT_FOUND', 'Badge tidak ditemukan.');
      const cur = await grantsOf(sb, String(t.id));
      if (!cur) throw new ApiError(500, 'DB_ERROR', 'Gagal membaca badge pengguna.');
      const grants = cur.filter(g => g.id !== id);
      grants.push({ id, note: cleanStr(body.note, 200), by: me.username, at: new Date().toISOString() });
      await setSetting(sb, userKey(t.id), grants, me.username);
      await auditLog(sb, req, me, 'forum_badge_give', t.username, { name: d.name });
      return ok({ username: t.username, badge_id: id });
    },
    async forum_badge_take(req, body, sb) {
      const me = await staff(req, body, sb); const t = await target(sb, body); const id = cleanStr(body.badge_id, 40);
      const grants = await grantsOf(sb, String(t.id));
      if (!grants) throw new ApiError(500, 'DB_ERROR', 'Gagal membaca badge pengguna.');
      if (!grants.some(g => g.id === id && !g.revoked)) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak memiliki badge itu.');
      // Ditandai dicabut (bukan dihapus) agar quest tidak memberikannya lagi.
      await setSetting(sb, userKey(t.id), grants.map(g => g.id === id ? { id, revoked: true, by: me.username, at: new Date().toISOString() } : g), me.username);
      await auditLog(sb, req, me, 'forum_badge_take', t.username, { name: id });
      return ok({ username: t.username, badge_id: id });
    }
  };
}
