/** Forum v2: blokir pengguna, pin post, mute anggota, pin profil. Migrasi: 20261231_forum_v2.sql */
import { ApiError, cleanStr } from './core.js';
import { auditLog } from './features.js';
import { _h, followInfo, userMap } from './forum.js';
// Mengunci wildcard LIKE (%, _, \) agar input pengguna hanya cocok persis.
const likeEsc = s => String(s ?? '').replace(/[\\%_]/g, '\\$&');
const { reqUser, stateOf, ok, must } = _h;
const roleOf = u => String(u?.role || 'user').toLowerCase();
const isStaff = u => ['admin', 'developer'].includes(roleOf(u));
async function byName(sb, name) {
  const n = cleanStr(name, 40);
  const { data } = await sb.from('user_accounts').select('id,username,role').ilike('username', likeEsc(n)).maybeSingle();
  if (!data || String(data.username).toLowerCase() !== n.toLowerCase()) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  return data;
}
const canModerate = async (sb, u) => {
  if (isStaff(u)) return true;
  const { data: ug } = await sb.from('forum_user_groups').select('group_id').eq('user_id', String(u.id));
  return (ug || []).some(g => g.group_id === 'moderator');
};

const B64MAX = 700 * 1024, DRAFT_MAX = 200 * 1024, IMG_MAX = 500 * 1024;
const ATT_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const AUTH = {
  // Fitur 3: draf disimpan di server dalam bentuk base64 (agar bisa dilanjutkan di perangkat lain).
  async forum_draft_save(req, body, sb) {
    const u = await reqUser(req, body, sb); const key = cleanStr(body.key, 40);
    if (!key) throw new ApiError(400, 'VALIDATION', 'Kunci draf kosong.');
    const raw = JSON.stringify(body.draft || {});
    if (Buffer.byteLength(raw) > DRAFT_MAX) throw new ApiError(400, 'VALIDATION', 'Draf terlalu besar.');
    must(await sb.from('forum_drafts').upsert({ user_id: String(u.id), key, data: Buffer.from(raw, 'utf8').toString('base64'), updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' }));
    return ok({ key });
  },
  async forum_draft_get(req, body, sb) {
    const u = await reqUser(req, body, sb); const key = cleanStr(body.key, 40);
    const { data } = await sb.from('forum_drafts').select('data').eq('user_id', String(u.id)).eq('key', key).maybeSingle();
    let draft = null; try { draft = data?.data ? JSON.parse(Buffer.from(data.data, 'base64').toString('utf8')) : null; } catch { draft = null; }
    return ok({ draft });
  },
  async forum_draft_delete(req, body, sb) {
    const u = await reqUser(req, body, sb);
    must(await sb.from('forum_drafts').delete().eq('user_id', String(u.id)).eq('key', cleanStr(body.key, 40)));
    return ok({});
  },
  // Fitur 4: lampiran gambar dikirim sebagai base64, disimpan, lalu dirujuk dengan att:ID.
  async forum_attach(req, body, sb) {
    const u = await reqUser(req, body, sb);
    const mime = String(body.mime || '').toLowerCase();
    if (!ATT_MIME.includes(mime)) throw new ApiError(400, 'VALIDATION', 'Hanya gambar PNG, JPEG, WEBP, atau GIF.');
    const data = String(body.data || '').replace(/^data:[^;]+;base64,/, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length > B64MAX) throw new ApiError(400, 'VALIDATION', 'Gambar tidak valid atau lebih dari 500 KB.');
    if (Buffer.from(data, 'base64').length > IMG_MAX) throw new ApiError(400, 'VALIDATION', 'Gambar lebih dari 500 KB.');
    const { data: row, error } = await sb.from('forum_attachments').insert({ user_id: String(u.id), mime, data, created_at: new Date().toISOString() }).select('id').single();
    if (error || !row) throw new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261235_forum_batch3.sql di Supabase.');
    return ok({ id: row.id, token: `att:${row.id}` });
  },
  async forum_attach_get(req, body, sb) {
    const u = await reqUser(req, body, sb);
    const id = Number(body.id);
    if (!Number.isInteger(id) || id < 1) throw new ApiError(400, 'VALIDATION', 'ID gambar tidak valid.');
    const { data } = await sb.from('forum_attachments').select('user_id,mime,data').eq('id', id).maybeSingle();
    if (!data) throw new ApiError(404, 'NOT_FOUND', 'Gambar tidak ditemukan.');
    // Hanya pemilik, atau pembaca yang bisa melihat postingan yang memakai gambar ini.
    if (String(data.user_id) !== String(u.id)) {
      const { data: refs } = await sb.from('forum_posts').select('discussion_id').ilike('content', `%att:${id})%`).eq('is_hidden', false).eq('is_approved', true).limit(20);
      let visible = false;
      for (const r of refs || []) {
        const { data: d } = await sb.from('forum_discussions').select('tag_ids,is_hidden,is_approved').eq('id', r.discussion_id).maybeSingle();
        if (!d || d.is_hidden || !d.is_approved) continue;
        const tags = await sb.from('forum_tags').select('id,restricted').then(x => x.data || []).catch(() => []);
        const restricted = new Set(tags.filter(t => t.restricted).map(t => t.id));
        if (!(d.tag_ids || []).some(t => restricted.has(t))) { visible = true; break; }
      }
      if (!visible) throw new ApiError(404, 'NOT_FOUND', 'Gambar tidak ditemukan.');
    }
    return ok({ src: `data:${data.mime};base64,${data.data}` });
  },
  // Fitur 10: cari diskusi yang judulnya mirip sebelum membuat diskusi baru.
  async forum_similar(req, body, sb) {
    await reqUser(req, body, sb);
    const words = [...new Set(String(body.title || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/i).filter(w => w.length >= 4))].slice(0, 3);
    if (!words.length) return ok({ items: [] });
    const { data } = await sb.from('forum_discussions').select('id,title,slug').eq('is_hidden', false).eq('is_approved', true).ilike('title', `%${words[0]}%`).limit(5);
    return ok({ items: (data || []).map(d => ({ id: d.id, title: d.title })) });
  },
  // Fitur 15: ikuti / berhenti mengikuti profil pengguna lain.
  async forum_user_follow(req, body, sb) {
    const u = await reqUser(req, body, sb); const t = await byName(sb, body.username);
    if (String(t.id) === String(u.id)) throw new ApiError(400, 'VALIDATION', 'Tidak bisa mengikuti diri sendiri.');
    if (body.on === false) must(await sb.from('forum_user_follows').delete().eq('follower_id', String(u.id)).eq('followed_id', String(t.id)));
    else {
      must(await sb.from('forum_user_follows').upsert({ follower_id: String(u.id), followed_id: String(t.id) }, { onConflict: 'follower_id,followed_id' }));
      await sb.from('forum_notifications').insert({ user_id: String(t.id), type: 'follow', from_user: u.username, title: null });
    }
    const info = await followInfo(sb, String(t.id), String(u.id));
    return ok({ username: t.username, following: body.on !== false, followers: info.followers });
  },
  async forum_block(req, body, sb) {
    const u = await reqUser(req, body, sb); const t = await byName(sb, body.username);
    if (String(t.id) === String(u.id)) throw new ApiError(400, 'VALIDATION', 'Tidak bisa memblokir diri sendiri.');
    if (body.on === false) must(await sb.from('forum_blocks').delete().eq('blocker_id', String(u.id)).eq('blocked_id', String(t.id)));
    else must(await sb.from('forum_blocks').upsert({ blocker_id: String(u.id), blocked_id: String(t.id) }, { onConflict: 'blocker_id,blocked_id' }));
    return ok({ username: t.username, blocked: body.on !== false });
  },
  async forum_blocks(req, body, sb) {
    const u = await reqUser(req, body, sb);
    const { data } = await sb.from('forum_blocks').select('blocked_id,created_at').eq('blocker_id', String(u.id)).order('created_at', { ascending: false });
    const ids = (data || []).map(x => x.blocked_id);
    const { data: us } = ids.length ? await sb.from('user_accounts').select('id,username,verified').in('id', ids) : { data: [] };
    const m = new Map((us || []).map(x => [String(x.id), x]));
    return ok({ users: await userMap(sb, (us || []).map(x => x.username)), blocks: (data || []).map(x => ({ username: m.get(String(x.blocked_id))?.username || '?', verified: !!m.get(String(x.blocked_id))?.verified, created_at: x.created_at })) });
  },
  async forum_pin_post(req, body, sb) {
    const u = await reqUser(req, body, sb);
    const { data: p } = await sb.from('forum_posts').select('id,discussion_id,is_hidden,is_approved').eq('id', Number(body.post_id)).maybeSingle();
    if (!p || p.is_hidden || !p.is_approved) throw new ApiError(404, 'NOT_FOUND', 'Post tidak ditemukan.');
    const { data: d } = await sb.from('forum_discussions').select('id,user_id,title').eq('id', p.discussion_id).maybeSingle();
    if (!d) throw new ApiError(404, 'NOT_FOUND', 'Diskusi tidak ditemukan.');
    if (!(await canModerate(sb, u)) && String(d.user_id) !== String(u.id)) throw new ApiError(403, 'FORBIDDEN', 'Hanya pembuat diskusi atau moderator yang bisa menyematkan post.');
    const on = body.on !== false;
    if (on) { const { data: ex } = await sb.from('forum_posts').select('id').eq('discussion_id', d.id).eq('is_pinned', true).limit(5); if ((ex || []).filter(x => x.id !== p.id).length >= 3) throw new ApiError(400, 'LIMIT', 'Maksimal 3 post yang disematkan per diskusi.'); }
    must(await sb.from('forum_posts').update({ is_pinned: on, pinned_by: on ? u.username : null }).eq('id', p.id));
    return ok({ pinned: on });
  },
  async forum_profile_pin(req, body, sb) {
    const u = await reqUser(req, body, sb);
    const id = Number(body.discussion_id);
    const { data: d } = await sb.from('forum_discussions').select('id,user_id,is_hidden,is_approved').eq('id', id).maybeSingle();
    if (!d || String(d.user_id) !== String(u.id) || d.is_hidden || !d.is_approved) throw new ApiError(404, 'NOT_FOUND', 'Hanya diskusi milik Anda yang bisa disematkan di profil.');
    const st = await stateOf(sb, u.id); let pins = (Array.isArray(st?.pins) ? st.pins : []).map(Number).filter(Boolean);
    if (body.on === false) pins = pins.filter(x => x !== id);
    else { if (!pins.includes(id)) { if (pins.length >= 3) throw new ApiError(400, 'LIMIT', 'Maksimal 3 diskusi disematkan di profil.'); pins.push(id); } }
    must(await sb.from('forum_user_state').upsert({ user_id: String(u.id), pins, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
    return ok({ pins });
  },
  async forum_mute(req, body, sb) {
    const u = await reqUser(req, body, sb);
    if (!(await canModerate(sb, u))) throw new ApiError(403, 'FORBIDDEN', 'Hanya moderator yang bisa me-mute anggota.');
    const t = await byName(sb, body.username);
    if (isStaff(t) || String(t.id) === String(u.id)) throw new ApiError(403, 'FORBIDDEN', 'Akun ini tidak dapat di-mute.');
    const mins = body.minutes === 0 || body.minutes === '0' ? 0 : Math.min(525600, Math.max(1, +body.minutes || 0));
    const scope = ['all', 'replies', 'topics'].includes(body.scope) ? body.scope : 'all';
    const until = mins ? new Date(Date.now() + mins * 60000).toISOString() : null;
    must(await sb.from('forum_user_state').upsert({ user_id: String(t.id), muted_until: until, mute_scope: mins ? scope : null, mute_reason: mins ? cleanStr(body.reason, 200) : null, muted_by: mins ? u.username : null, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
    await auditLog(sb, req, u, mins ? 'forum_mute' : 'forum_unmute', t.username, { minutes: mins, scope, reason: cleanStr(body.reason, 200) });
    return ok({ username: t.username, until, scope: mins ? scope : null });
  }
};
