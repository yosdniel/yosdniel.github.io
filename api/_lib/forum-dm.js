/**
 * DM Forum end-to-end. Enkripsi/dekripsi HANYA di browser (WebCrypto ECDH P-256 + AES-GCM).
 * Server menyimpan: kunci publik, kunci privat yang sudah dibungkus passphrase, dan ciphertext.
 * Migrasi: 20261230_forum_dm.sql
 */
import { ApiError, cleanStr } from './core.js';
import { _h, userMap } from './forum.js';
// Mengunci wildcard LIKE (%, _, \) agar input pengguna hanya cocok persis.
const likeEsc = s => String(s ?? '').replace(/[\\%_]/g, '\\$&');
const { reqUser, stateOf, suspendedNow, ok, must } = _h;
const B64 = /^[A-Za-z0-9+/=_-]+$/;
const dbm = r => must(r);
const pair = (x, y) => (String(x) < String(y) ? [String(x), String(y)] : [String(y), String(x)]);
const validJwk = k => k && typeof k === 'object' && k.kty === 'EC' && k.crv === 'P-256' && typeof k.x === 'string' && typeof k.y === 'string' && !k.d && JSON.stringify(k).length < 600;
async function byName(sb, name) {
  const n = cleanStr(name, 40).toLowerCase();
  if (!n) throw new ApiError(400, 'VALIDATION', 'Nama pengguna wajib.');
  const { data } = await sb.from('user_accounts').select('id,username,role,verified').ilike('username', likeEsc(n)).limit(1);
  const u = (data || [])[0];
  if (!u || String(u.username).toLowerCase() !== n) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  return u;
}

export const AUTH = {
  async dm_key_me(req, body, sb, auth) {
    const u = await reqUser(req, body, sb);
    const { data } = await sb.from('forum_keys').select('public_key,enc_private').eq('user_id', String(u.id)).maybeSingle();
    return ok({ has_key: !!data, public_key: data?.public_key || null, enc_private: data?.enc_private || null });
  },
  async dm_key_set(req, body, sb) {
    const u = await reqUser(req, body, sb);
    if (!validJwk(body.public_key)) throw new ApiError(400, 'VALIDATION', 'Kunci publik tidak valid.');
    const enc = String(body.enc_private || '');
    if (enc.length < 40 || enc.length > 4000) throw new ApiError(400, 'VALIDATION', 'Kunci terbungkus tidak valid.');
    const { data: ex } = await sb.from('forum_keys').select('user_id').eq('user_id', String(u.id)).maybeSingle();
    if (ex && body.replace !== true) throw new ApiError(409, 'KEY_EXISTS', 'Kunci sudah ada. Gunakan reset kunci bila lupa passphrase (riwayat lama tidak bisa dibaca).');
    must(await sb.from('forum_keys').upsert({ user_id: String(u.id), public_key: body.public_key, enc_private: enc, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
    return ok({});
  },
  async dm_key_get(req, body, sb) {
    await reqUser(req, body, sb);
    const t = await byName(sb, body.username);
    const { data } = await sb.from('forum_keys').select('public_key').eq('user_id', String(t.id)).maybeSingle();
    return ok({ username: t.username, verified: !!t.verified, public_key: data?.public_key || null });
  },
  async dm_threads(req, body, sb) {
    const u = await reqUser(req, body, sb); const me = String(u.id);
    const [a, b] = await Promise.all([
      sb.from('forum_dm_threads').select('*').eq('user_a', me).order('last_at', { ascending: false }).limit(100),
      sb.from('forum_dm_threads').select('*').eq('user_b', me).order('last_at', { ascending: false }).limit(100)
    ]);
    const ths = [...dbm(a) || [], ...dbm(b) || []].sort((x, y) => String(y.last_at).localeCompare(String(x.last_at))).slice(0, 100);
    const others = ths.map(t => (t.user_a === me ? t.user_b : t.user_a));
    const names = {}; const keys = {}; const vf = {};
    if (others.length) {
      const { data: us } = await sb.from('user_accounts').select('id,username,verified').in('id', others); (us || []).forEach(x => { names[String(x.id)] = x.username; vf[String(x.id)] = !!x.verified; });
      const { data: ks } = await sb.from('forum_keys').select('user_id,public_key').in('user_id', others); (ks || []).forEach(x => { keys[String(x.user_id)] = x.public_key; });
    }
    const { data: myb } = await sb.from('forum_blocks').select('blocked_id').eq('blocker_id', me); const mb = new Set((myb || []).map(x => String(x.blocked_id)));
    const out = [];
    for (const t of ths) {
      const o = t.user_a === me ? t.user_b : t.user_a;
      const { data: un } = await sb.from('forum_dm_messages').select('id').eq('thread_id', t.id).neq('sender_id', me).is('read_at', null).limit(100);
      const { data: last } = await sb.from('forum_dm_messages').select('id,sender_id,ciphertext,iv,created_at').eq('thread_id', t.id).order('id', { ascending: false }).limit(1);
      out.push({ id: t.id, blocked: mb.has(String(o)), user: names[o] || '?', verified: !!vf[o], last_at: t.last_at, unread: (un || []).length, public_key: keys[o] || null, last: (last || [])[0] ? { mine: String(last[0].sender_id) === me, ciphertext: last[0].ciphertext, iv: last[0].iv } : null });
    }
    return ok({ threads: out, unread: out.reduce((s, t) => s + t.unread, 0), users: await userMap(sb, out.map(t => t.user)) });
  },
  async dm_unread(req, body, sb) {
    const u = await reqUser(req, body, sb); const me = String(u.id);
    const [a, b] = await Promise.all([sb.from('forum_dm_threads').select('id').eq('user_a', me), sb.from('forum_dm_threads').select('id').eq('user_b', me)]);
    const ids = [...(a.data || []), ...(b.data || [])].map(t => t.id);
    if (!ids.length) return ok({ unread: 0 });
    const { data } = await sb.from('forum_dm_messages').select('id').in('thread_id', ids).neq('sender_id', me).is('read_at', null).limit(200);
    return ok({ unread: (data || []).length });
  },
  async dm_send(req, body, sb) {
    const u = await reqUser(req, body, sb); const me = String(u.id);
    const st = await stateOf(sb, u.id);
    if (suspendedNow(st)) throw new ApiError(403, 'SUSPENDED', 'Akun Anda ditangguhkan.');
    const t = await byName(sb, body.username);
    if (String(t.id) === me) throw new ApiError(400, 'VALIDATION', 'Tidak bisa mengirim pesan ke diri sendiri.');
    { const [x1, x2] = await Promise.all([sb.from('forum_blocks').select('blocker_id').eq('blocker_id', me).eq('blocked_id', String(t.id)), sb.from('forum_blocks').select('blocker_id').eq('blocker_id', String(t.id)).eq('blocked_id', me)]);
      if ((x1.data || []).length) throw new ApiError(403, 'BLOCKED', 'Anda memblokir pengguna ini. Buka blokir untuk mengirim pesan.');
      if ((x2.data || []).length) throw new ApiError(403, 'BLOCKED', 'Pesan tidak dapat dikirim ke pengguna ini.'); }
    const ct = String(body.ciphertext || ''), iv = String(body.iv || '');
    if (!ct || ct.length > 16000 || !B64.test(ct) || iv.length < 12 || iv.length > 32 || !B64.test(iv)) throw new ApiError(400, 'VALIDATION', 'Pesan terenkripsi tidak valid.');
    const { data: myk } = await sb.from('forum_keys').select('user_id').eq('user_id', me).maybeSingle();
    if (!myk) throw new ApiError(409, 'NO_KEY', 'Aktifkan enkripsi DM dulu.');
    const { data: tk } = await sb.from('forum_keys').select('user_id').eq('user_id', String(t.id)).maybeSingle();
    if (!tk) throw new ApiError(409, 'RECIPIENT_NO_KEY', `@${t.username} belum mengaktifkan DM terenkripsi.`);
    const [x, y] = pair(me, t.id);
    let { data: th } = await sb.from('forum_dm_threads').select('*').eq('user_a', x).eq('user_b', y).maybeSingle();
    // batasi laju: maks 20 pesan / menit
    if (th) { const since = new Date(Date.now() - 60000).toISOString(); const { data: rc } = await sb.from('forum_dm_messages').select('id').eq('thread_id', th.id).eq('sender_id', me).gt('created_at', since).limit(25); if ((rc || []).length >= 20) throw new ApiError(429, 'RATE', 'Terlalu cepat, coba sesaat lagi.'); }
    if (!th) { const r = await sb.from('forum_dm_threads').insert({ user_a: x, user_b: y, last_sender: me }).select('*').single(); th = must(r); }
    const now = new Date().toISOString();
    const m = must(await sb.from('forum_dm_messages').insert({ thread_id: th.id, sender_id: me, ciphertext: ct, iv, created_at: now }).select('id,created_at').single());
    await sb.from('forum_dm_threads').update({ last_at: now, last_sender: me }).eq('id', th.id);
    return ok({ thread_id: th.id, id: m.id, created_at: m.created_at });
  },
  async dm_messages(req, body, sb) {
    const u = await reqUser(req, body, sb); const me = String(u.id);
    const tid = parseInt(body.thread_id, 10); if (!tid) throw new ApiError(400, 'VALIDATION', 'thread_id wajib.');
    const { data: th } = await sb.from('forum_dm_threads').select('*').eq('id', tid).maybeSingle();
    if (!th || (th.user_a !== me && th.user_b !== me)) throw new ApiError(404, 'NOT_FOUND', 'Percakapan tidak ditemukan.');
    let q = sb.from('forum_dm_messages').select('id,sender_id,ciphertext,iv,created_at,read_at').eq('thread_id', tid).order('id', { ascending: false }).limit(40);
    const before = parseInt(body.before, 10); if (before) q = q.lt('id', before);
    const rows = (must(await q) || []).reverse();
    const unread = rows.filter(r => String(r.sender_id) !== me && !r.read_at).map(r => r.id);
    if (unread.length) await sb.from('forum_dm_messages').update({ read_at: new Date().toISOString() }).in('id', unread);
    const o = th.user_a === me ? th.user_b : th.user_a;
    const { data: ou } = await sb.from('user_accounts').select('username,verified').eq('id', o).maybeSingle();
    const { data: ok2 } = await sb.from('forum_keys').select('public_key').eq('user_id', o).maybeSingle();
    const { data: b1 } = await sb.from('forum_blocks').select('blocker_id').eq('blocker_id', me).eq('blocked_id', o); const { data: b2 } = await sb.from('forum_blocks').select('blocker_id').eq('blocker_id', o).eq('blocked_id', me);
    return ok({ users: await userMap(sb, [ou?.username]), thread_id: tid, blocked_by_me: (b1 || []).length > 0, blocked_me: (b2 || []).length > 0, user: ou?.username || '?', verified: !!ou?.verified, public_key: ok2?.public_key || null, more: rows.length === 40, messages: rows.map(r => ({ id: r.id, mine: String(r.sender_id) === me, ciphertext: r.ciphertext, iv: r.iv, created_at: r.created_at, read: !!r.read_at })) });
  },
  async dm_thread_delete(req, body, sb) {
    const u = await reqUser(req, body, sb); const me = String(u.id);
    const tid = parseInt(body.thread_id, 10);
    const { data: th } = await sb.from('forum_dm_threads').select('*').eq('id', tid).maybeSingle();
    if (!th || (th.user_a !== me && th.user_b !== me)) throw new ApiError(404, 'NOT_FOUND', 'Percakapan tidak ditemukan.');
    must(await sb.from('forum_dm_messages').delete().eq('thread_id', tid)); must(await sb.from('forum_dm_threads').delete().eq('id', tid));
    return ok({});
  }
};
