/**
 * Verifikasi akun (centang biru) + badge. Verifikasi HANYA diberikan developer.
 * Badge: quest otomatis (dihitung dari data akun) atau diberikan manual oleh developer.
 * Badge kustom disimpan di app_settings 'badge_defs'. Migrasi: 20261228_badges.sql
 */
import { ApiError, cleanStr } from './core.js';
import { requireRole, auditLog, getSetting, setSetting } from './features.js';
// Mengunci wildcard LIKE (%, _, \) agar input pengguna hanya cocok persis.
const likeEsc = s => String(s ?? '').replace(/[\\%_]/g, '\\$&');

const ok = body => ({ status: 200, body: { success: true, ...body } });
const migErr = () => new ApiError(503, 'MIGRATION_REQUIRED', 'Jalankan migrasi 20261228_badges.sql.');
export const RARITY = { common: { label: 'Umum', pts: 10 }, rare: { label: 'Langka', pts: 25 }, epic: { label: 'Epik', pts: 60 }, legendary: { label: 'Legendaris', pts: 150 } };
export const METRICS = { devices: 'Perangkat tertaut', paid: 'Pembayaran sukses', referrals: 'Referral berhasil', age_days: 'Umur akun (hari)', email: 'Email terverifikasi (1/0)' };
export const LEVELS = [[0, 'Pemula'], [30, 'Aktif'], [90, 'Terpercaya'], [200, 'Pro'], [400, 'Legenda']];

export const BUILTIN = [
  { id: 'early', name: 'Pengguna Awal', icon: 'rocket', desc: 'Bergabung di masa awal MindHUB.', rarity: 'rare', quest: { metric: 'joined_before', min: '2027-01-31' }, builtin: true },
  { id: 'email', name: 'Email Terverifikasi', icon: 'envelope', desc: 'Memverifikasi email akun.', rarity: 'common', quest: { metric: 'email', min: 1 }, builtin: true },
  { id: 'dev1', name: 'Perangkat Pertama', icon: 'desktop', desc: 'Menautkan perangkat pertama.', rarity: 'common', quest: { metric: 'devices', min: 1 }, builtin: true },
  { id: 'dev3', name: 'Multi-Perangkat', icon: 'puzzle', desc: 'Menautkan 3 perangkat.', rarity: 'rare', quest: { metric: 'devices', min: 3 }, builtin: true },
  { id: 'pay1', name: 'Pelanggan', icon: 'card', desc: 'Pembayaran sukses pertama.', rarity: 'common', quest: { metric: 'paid', min: 1 }, builtin: true },
  { id: 'pay5', name: 'Pelanggan Setia', icon: 'gem', desc: '5 pembayaran sukses.', rarity: 'epic', quest: { metric: 'paid', min: 5 }, builtin: true },
  { id: 'ref1', name: 'Pengajak', icon: 'handshake', desc: 'Mengajak 1 teman lewat referral.', rarity: 'common', quest: { metric: 'referrals', min: 1 }, builtin: true },
  { id: 'ref5', name: 'Duta MindHUB', icon: 'bullhorn', desc: 'Mengajak 5 teman lewat referral.', rarity: 'epic', quest: { metric: 'referrals', min: 5 }, builtin: true },
  { id: 'age90', name: 'Veteran 90 Hari', icon: 'shield', desc: 'Akun aktif lebih dari 90 hari.', rarity: 'rare', quest: { metric: 'age_days', min: 90 }, builtin: true },
  { id: 'age365', name: 'Veteran 1 Tahun', icon: 'trophy', desc: 'Akun aktif lebih dari 1 tahun.', rarity: 'legendary', quest: { metric: 'age_days', min: 365 }, builtin: true }
];

const cleanDef = (d, builtinOk = false) => {
  const id = cleanStr(d.id, 32).toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{1,31}$/.test(id)) throw new ApiError(400, 'VALIDATION', 'ID badge 2–32 karakter: huruf kecil, angka, - atau _.');
  if (!builtinOk && BUILTIN.some(b => b.id === id)) throw new ApiError(400, 'VALIDATION', 'ID dipakai badge bawaan.');
  const name = cleanStr(d.name, 40); if (name.length < 2) throw new ApiError(400, 'VALIDATION', 'Nama badge minimal 2 karakter.');
  const rarity = RARITY[d.rarity] ? d.rarity : 'common';
  let quest = null;
  if (d.quest && d.quest.metric) {
    if (!METRICS[d.quest.metric]) throw new ApiError(400, 'VALIDATION', 'Metrik quest tidak dikenal.');
    const min = Number(d.quest.min); if (!isFinite(min) || min < 1 || min > 100000) throw new ApiError(400, 'VALIDATION', 'Target quest 1–100000.');
    quest = { metric: d.quest.metric, min };
  }
  return { id, name, icon: cleanStr(d.icon, 8) || '🏅', desc: cleanStr(d.desc, 140), rarity, quest };
};
async function customDefs(sb) { const v = await getSetting(sb, 'badge_defs', []); return Array.isArray(v) ? v : []; }
async function overrides(sb) { const v = await getSetting(sb, 'badge_over', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
const mergeBuiltin = (b, o) => o ? { ...b, ...o, id: b.id, builtin: true, overridden: true } : b;
const builtinsWith = async sb => { const o = await overrides(sb); return BUILTIN.map(b => mergeBuiltin(b, o[b.id])); };
const allDefs = async sb => [...(await builtinsWith(sb)).filter(b => !b.disabled), ...(await customDefs(sb))];

async function metricsFor(sb, user) {
  const uid = String(user.id);
  const [lic, tx, ref] = await Promise.all([
    sb.from('licenses').select('device_id').eq('user_id', uid),
    sb.from('licenses').select('device_id').eq('user_id', uid).then(async r => {
      const ids = (r.data || []).map(x => x.device_id); if (!ids.length) return { data: [] };
      return sb.from('transactions').select('id').in('device_id', ids).limit(500);
    }),
    sb.from('referral_uses').select('id').eq('referrer_id', uid)
  ]);
  const created = Date.parse(user.created_at || '') || Date.now();
  return {
    devices: (lic.data || []).length, paid: (tx.data || []).length, referrals: (ref.data || []).length,
    age_days: Math.floor((Date.now() - created) / 864e5), email: user.email_verified === false ? 0 : 1,
    joined: user.created_at ? String(user.created_at).slice(0, 10) : null
  };
}
const reached = (q, m) => !q ? false : q.metric === 'joined_before' ? !!m.joined && m.joined < String(q.min) : (m[q.metric] || 0) >= q.min;
const progress = (q, m) => !q || q.metric === 'joined_before' ? null : { cur: Math.min(m[q.metric] || 0, q.min), min: q.min, label: METRICS[q.metric] };
export const levelOf = pts => { let L = LEVELS[0], next = null; for (let i = 0; i < LEVELS.length; i++) if (pts >= LEVELS[i][0]) { L = LEVELS[i]; next = LEVELS[i + 1] || null; } return { name: L[1], from: L[0], next: next ? { name: next[1], at: next[0] } : null }; };

async function userBadges(sb, uid) {
  const { data, error } = await sb.from('user_badges').select('*').eq('user_id', uid);
  if (error) throw migErr();
  return data || [];
}
async function compose(sb, user, { evaluate }) {
  const uid = String(user.id);
  const [defs, rows, m] = await Promise.all([allDefs(sb), userBadges(sb, uid), metricsFor(sb, user)]);
  const byId = new Map(rows.map(r => [r.badge_id, r]));
  if (evaluate) {
    for (const d of defs) {
      const r = byId.get(d.id);
      if (!r && reached(d.quest, m)) {
        const row = { user_id: uid, badge_id: d.id, source: 'auto', granted_by: 'quest', granted_at: new Date().toISOString(), revoked: false };
        const { error } = await sb.from('user_badges').upsert(row, { onConflict: 'user_id,badge_id' });
        if (!error) byId.set(d.id, row);
      }
    }
  }
  let points = 0;
  const badges = defs.map(d => {
    const r = byId.get(d.id), earned = !!r && !r.revoked;
    if (earned) points += (RARITY[d.rarity] || RARITY.common).pts;
    return { id: d.id, name: d.name, icon: d.icon, desc: d.desc, rarity: d.rarity, custom: !d.builtin, quest: d.quest || null,
      earned, source: earned ? r.source : null, at: earned ? r.granted_at : null, note: earned ? r.note || null : null, progress: earned ? null : progress(d.quest, m) };
  });
  return { badges, points, level: levelOf(points), metrics: m };
}

export async function myBadges(req, body, sb, auth) {
  const user = await requireRole(sb, auth, ['user', 'admin', 'developer']);
  const c = await compose(sb, user, { evaluate: true });
  return ok({ verified: !!user.verified, verified_at: user.verified_at || null, ...c, rarity: RARITY });
}
export async function badgeCatalog(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  return ok({ builtin: await builtinsWith(sb), custom: await customDefs(sb), metrics: METRICS, rarity: RARITY });
}
export async function badgeDefSave(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const bi = BUILTIN.find(b => b.id === cleanStr(body.id, 32).toLowerCase());
  if (bi) {
    const o = await overrides(sb);
    const q = body.quest === undefined || (bi.quest.metric === 'joined_before' && !(body.quest && body.quest.metric && body.quest.metric !== 'joined_before')) ? bi.quest : null;
    const d = cleanDef({ ...body, quest: q && q.metric === 'joined_before' ? null : (body.quest === undefined ? bi.quest : body.quest) }, true);
    d.quest = q && q.metric === 'joined_before' ? bi.quest : d.quest || bi.quest;
    d.disabled = body.disabled === true || body.disabled === 'true';
    o[bi.id] = { name: d.name, icon: d.icon, desc: d.desc, rarity: d.rarity, quest: d.quest, disabled: d.disabled };
    await setSetting(sb, 'badge_over', o, me.username);
    await auditLog(sb, req, me, 'badge_builtin_edit', bi.id, { name: d.name, disabled: d.disabled, quest: d.quest });
    return ok({ badge: { ...bi, ...o[bi.id], overridden: true } });
  }
  const def = cleanDef(body);
  const list = (await customDefs(sb)).filter(x => x.id !== def.id);
  if (list.length >= 40) throw new ApiError(400, 'LIMIT', 'Maksimal 40 badge kustom.');
  list.push(def); await setSetting(sb, 'badge_defs', list, me.username);
  await auditLog(sb, req, me, 'badge_def_save', def.id, { name: def.name, quest: def.quest });
  return ok({ badge: def });
}
export async function badgeDefDelete(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const id = cleanStr(body.id, 32).toLowerCase();
  if (BUILTIN.some(b => b.id === id)) {
    const o = await overrides(sb); delete o[id];
    await setSetting(sb, 'badge_over', o, me.username);
    await auditLog(sb, req, me, 'badge_builtin_reset', id);
    return ok({ id, reset: true });
  }
  const list = await customDefs(sb);
  if (!list.some(x => x.id === id)) throw new ApiError(404, 'NOT_FOUND', 'Badge kustom tidak ditemukan.');
  await setSetting(sb, 'badge_defs', list.filter(x => x.id !== id), me.username);
  await sb.from('user_badges').delete().eq('badge_id', id);
  await auditLog(sb, req, me, 'badge_def_delete', id);
  return ok({ id });
}
async function findTarget(sb, body) {
  const key = cleanStr(body.user_id || body.username || body.q, 80);
  if (!key) throw new ApiError(400, 'VALIDATION', 'Pengguna wajib diisi.');
  let { data } = await sb.from('user_accounts').select('*').eq('id', key).maybeSingle();
  if (!data) ({ data } = await sb.from('user_accounts').select('*').ilike('username', likeEsc(key)).maybeSingle());
  if (!data) ({ data } = await sb.from('user_accounts').select('*').ilike('email', likeEsc(key)).maybeSingle());
  if (!data) throw new ApiError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
  return data;
}
export async function badgeUserGet(req, body, sb, auth) {
  await requireRole(sb, auth, ['developer']);
  const u = await findTarget(sb, body);
  const c = await compose(sb, u, { evaluate: false });
  return ok({ user: { id: u.id, username: u.username, email: u.email, role: u.role, verified: !!u.verified, verified_at: u.verified_at || null, verified_by: u.verified_by || null }, ...c });
}
export async function userVerifySet(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const u = await findTarget(sb, body);
  const v = body.verified === true || body.verified === 'true';
  const upd = v ? { verified: true, verified_at: new Date().toISOString(), verified_by: me.username } : { verified: false, verified_at: null, verified_by: null };
  const { error } = await sb.from('user_accounts').update(upd).eq('id', u.id);
  if (error) throw /verified/.test(String(error.message)) ? migErr() : new ApiError(500, 'DB_ERROR', 'Gagal menyimpan verifikasi.');
  await auditLog(sb, req, me, v ? 'user_verify' : 'user_unverify', u.username, { user_id: u.id, note: cleanStr(body.note, 200) });
  return ok({ user_id: u.id, verified: v });
}
export async function badgeGrant(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const u = await findTarget(sb, body);
  const id = cleanStr(body.badge_id, 32).toLowerCase();
  if (!(await allDefs(sb)).some(d => d.id === id)) throw new ApiError(404, 'NOT_FOUND', 'Badge tidak ditemukan.');
  const row = { user_id: String(u.id), badge_id: id, source: 'manual', granted_by: me.username, note: cleanStr(body.note, 200) || null, revoked: false, granted_at: new Date().toISOString() };
  const { error } = await sb.from('user_badges').upsert(row, { onConflict: 'user_id,badge_id' });
  if (error) throw migErr();
  await auditLog(sb, req, me, 'badge_grant', u.username, { badge: id, note: row.note });
  return ok({ user_id: u.id, badge_id: id });
}
export async function badgeRevoke(req, body, sb, auth) {
  const me = await requireRole(sb, auth, ['developer']);
  const u = await findTarget(sb, body);
  const id = cleanStr(body.badge_id, 32).toLowerCase();
  const row = { user_id: String(u.id), badge_id: id, source: 'manual', granted_by: me.username, note: cleanStr(body.note, 200) || null, revoked: true, granted_at: new Date().toISOString() };
  const { error } = await sb.from('user_badges').upsert(row, { onConflict: 'user_id,badge_id' });
  if (error) throw migErr();
  await auditLog(sb, req, me, 'badge_revoke', u.username, { badge: id });
  return ok({ user_id: u.id, badge_id: id });
}

/** Definisi lencana (nama/ikon) untuk daftar id — dipakai profil Forum. */
export async function badgeDefsFor(sb, ids) {
  const set = new Set(ids); if (!set.size) return [];
  const all = [...(await builtinsWith(sb)), ...(await customDefs(sb))];
  return all.filter(b => set.has(b.id) && !b.disabled).map(b => ({ id: b.id, name: b.name, icon: b.icon, desc: b.desc, rarity: b.rarity || 'common' }));
}
