/**
 * Badge Forum — terpisah dari badge portal (badges.js). Dibuat & diberikan manual oleh admin/developer.
 * Disimpan di app_settings: definisi 'forum_badge_defs', pemberian per pengguna 'forum_badges_user:<id>'.
 */
import { ApiError, cleanStr, authenticate } from './core.js';
import { getSetting, setSetting, auditLog } from './features.js';

const DEFS = 'forum_badge_defs', userKey = uid => 'forum_badges_user:' + uid;
const RARITIES = ['common', 'rare', 'epic', 'legendary'];
const ok = body => ({ status: 200, body: { success: true, ...body } });
const list = v => (Array.isArray(v) ? v : []);
const defsOf = async sb => list(await getSetting(sb, DEFS, []));
const grantsOf = async (sb, uid) => list(await getSetting(sb, userKey(uid), []));

/** Badge forum milik pengguna. Badge yang definisinya sudah dihapus otomatis tidak tampil. */
export async function forumBadgesFor(sb, uid) {
  const grants = await grantsOf(sb, uid); if (!grants.length) return [];
  const defs = new Map((await defsOf(sb)).map(d => [d.id, d]));
  return grants.filter(g => defs.has(g.id)).map(g => ({ ...defs.get(g.id), note: g.note || '', at: g.at }));
}

async function target(sb, body) {
  const name = cleanStr(body.username, 40);
  if (!name) throw new ApiError(400, 'VALIDATION', 'Nama pengguna wajib diisi.');
  const { data } = await sb.from('user_accounts').select('id,username').ilike('username', name.replace(/[%_\\]/g, '\\$&')).maybeSingle();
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
    async forum_badge_catalog(req, body, sb) { await staff(req, body, sb); return ok({ badges: await defsOf(sb) }); },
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
      const badge = { id, name, icon: cleanStr(body.icon, 8) || '🏅', desc: cleanStr(body.desc, 140), rarity: RARITIES.includes(body.rarity) ? body.rarity : 'common' };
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
      return ok({ username: t.username, badges: await forumBadgesFor(sb, String(t.id)) });
    },
    async forum_badge_give(req, body, sb) {
      const me = await staff(req, body, sb); const t = await target(sb, body); const id = cleanStr(body.badge_id, 40);
      const d = (await defsOf(sb)).find(x => x.id === id);
      if (!d) throw new ApiError(404, 'NOT_FOUND', 'Badge tidak ditemukan.');
      const grants = (await grantsOf(sb, String(t.id))).filter(g => g.id !== id);
      grants.push({ id, note: cleanStr(body.note, 200), by: me.username, at: new Date().toISOString() });
      await setSetting(sb, userKey(t.id), grants, me.username);
      await auditLog(sb, req, me, 'forum_badge_give', t.username, { name: d.name });
      return ok({ username: t.username, badge_id: id });
    },
    async forum_badge_take(req, body, sb) {
      const me = await staff(req, body, sb); const t = await target(sb, body); const id = cleanStr(body.badge_id, 40);
      const grants = await grantsOf(sb, String(t.id));
      if (!grants.some(g => g.id === id)) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak memiliki badge itu.');
      await setSetting(sb, userKey(t.id), grants.filter(g => g.id !== id), me.username);
      await auditLog(sb, req, me, 'forum_badge_take', t.username, { name: id });
      return ok({ username: t.username, badge_id: id });
    }
  };
}
