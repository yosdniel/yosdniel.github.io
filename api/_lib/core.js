/**
 * Inti bersama API MindHUB: error, env, Supabase admin, CORS, rate limit, OTP, sesi, aktivitas.
 * Folder "_lib" tidak dijadikan route oleh Vercel.
 */
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

export const API_VERSION = '3.0.0';
export const SECRET_SALT = 'MINDSTUDIO2026'; // hanya untuk kompatibilitas format hash lama
export const MAX_DEVICES_PER_ACCOUNT = 3;
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function sendJson(res, status, payload) {
  return res.status(status).json(payload);
}

export function sendError(res, err) {
  const status = err.status || 500;
  const payload = { success: false, code: err.code || 'SERVER_ERROR', error: err.message, message: err.message, ...(err.extra || {}) };
  if (err.extra && err.extra.retry_after) res.setHeader('Retry-After', String(err.extra.retry_after));
  return res.status(status).json(payload);
}

// ---------- ENV ----------
export function getJwtSecret() {
  const s = process.env.JWT_SECRET;
  if (s) {
    if (s.length < 16) console.warn('[SECURITY] JWT_SECRET terlalu pendek (<16 karakter). Gunakan string acak panjang.');
    return s;
  }
  const legacy = process.env.EMAIL_PASS || process.env.SMTP_PASS;
  if (legacy) {
    console.warn('[SECURITY] JWT_SECRET belum diset, memakai fallback lama (password SMTP). Segera set JWT_SECRET.');
    return legacy;
  }
  throw new ApiError(500, 'SERVER_MISCONFIGURED', 'Server belum dikonfigurasi (JWT_SECRET).');
}

export function getSupabaseUrl() {
  return (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wzfqcuyxowhmyghpylvq.supabase.co').trim();
}

let _admin = null;
export function getSupabaseAdmin() {
  if (_admin) return _admin;
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!key) throw new ApiError(500, 'SERVER_MISCONFIGURED', 'Server belum dikonfigurasi (SUPABASE_SERVICE_ROLE_KEY).');
  _admin = createClient(getSupabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
  return _admin;
}

export function isMissingTable(err) {
  const m = `${err?.code || ''} ${err?.message || ''}`;
  return /42P01|PGRST205|does not exist|schema cache/i.test(m);
}

// ---------- CORS ----------
const DEFAULT_ORIGINS = [
  'https://mindspace-id.vercel.app',
  'https://www.minduniverse.id',
  'https://minduniverse.id',
  'https://yosdniel.github.io'
];
export function applyCors(req, res) {
  const extra = String(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const allowed = new Set([...DEFAULT_ORIGINS, ...extra]);
  if (process.env.VERCEL_URL) allowed.add('https://' + process.env.VERCEL_URL);
  const origin = String(req.headers?.origin || '');
  res.setHeader('Vary', 'Origin');
  if (origin && (allowed.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, X-MS-Integrity, X-MS-Version, X-MS-Hash, X-MS-Client');
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

// ---------- REQUEST ----------
export function clientIp(req) {
  // Header yang diisi platform (Vercel) didahulukan agar tidak bisa dipalsukan klien.
  const vf = String(req.headers?.['x-vercel-forwarded-for'] || '').split(',')[0].trim();
  const xf = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return vf || req.headers?.['x-real-ip'] || xf || req.socket?.remoteAddress || 'unknown';
}
export const userAgent = req => String(req.headers?.['user-agent'] || '').slice(0, 300);

// ---------- VALIDASI ----------
export const V = {
  username: s => /^[a-z0-9_]{3,24}$/.test(s),
  email: s => s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
  password: s => s.length >= 8 && s.length <= 128 && /[A-Za-z]/.test(s) && /[0-9]/.test(s),
  deviceId: s => /^[A-Z0-9_\-:.]{4,64}$/.test(s),
  otp: s => /^\d{6}$/.test(s),
  label: s => s.length >= 1 && s.length <= 32
};
export const cleanStr = (v, max = 200) => String(v ?? '').trim().slice(0, max);

export function normalizeDeviceIds(raw, max = MAX_DEVICES_PER_ACCOUNT) {
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === 'string' && raw.trim()) {
    try { const p = JSON.parse(raw); list = Array.isArray(p) ? p : [raw]; } catch { list = [raw]; }
  }
  const clean = list.map(i => String(i || '').trim().toUpperCase()).filter(Boolean);
  const cap = Number.isFinite(Number(max)) && Number(max) > 0 ? Math.min(50, Math.round(Number(max))) : MAX_DEVICES_PER_ACCOUNT;
  return [...new Set(clean)].slice(0, cap);
}

// ---------- PASSWORD ----------
const sha256 = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Hash kanonik (kompatibel dengan portal/admin): SHA-256(password + salt). */
export const hashPasswordCanonical = plain => sha256(String(plain) + SECRET_SALT);

/**
 * @returns {Promise<{ok:boolean, legacy:boolean}>} legacy=true bila cocok lewat format lama (perlu di-upgrade).
 */
export async function verifyPassword(plain, stored) {
  const s = String(stored || '').trim();
  if (!s) return { ok: false, legacy: false };
  if (/^\$2[aby]\$/.test(s)) {
    const bcrypt = (await import('bcryptjs')).default;
    return { ok: await bcrypt.compare(plain, s), legacy: false };
  }
  if (/^[a-f0-9]{64}$/i.test(s)) {
    const low = s.toLowerCase();
    if (safeEq(hashPasswordCanonical(plain), low)) return { ok: true, legacy: false };
    if (safeEq(sha256(String(plain)), low)) return { ok: true, legacy: true };
    return { ok: false, legacy: false };
  }
  return { ok: safeEq(s, plain), legacy: true }; // teks polos lama
}

// ---------- RATE LIMIT ----------
export async function countAttempts(sb, kind, key, windowSec) {
  try {
    const since = new Date(Date.now() - windowSec * 1000).toISOString();
    const { count, error } = await sb.from('auth_attempts').select('id', { count: 'exact', head: true })
      .eq('kind', kind).eq('key', key).gte('created_at', since);
    if (error) throw error;
    return count || 0;
  } catch (e) {
    if (!isMissingTable(e)) console.warn('countAttempts:', e.message);
    return 0; // fail-open bila tabel belum ada
  }
}
export async function recordAttempt(sb, kind, key) {
  try { await sb.from('auth_attempts').insert({ kind, key }); } catch (e) { /* best effort */ }
}
export async function clearAttempts(sb, kind, key) {
  try { await sb.from('auth_attempts').delete().eq('kind', kind).eq('key', key); } catch (e) { /* best effort */ }
}
/** Lempar 429 bila jumlah percobaan sudah mencapai batas. */
export async function enforceLimit(sb, kind, key, max, windowSec, msg) {
  const n = await countAttempts(sb, kind, key, windowSec);
  if (n >= max) {
    throw new ApiError(429, 'RATE_LIMITED', msg || 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.', { retry_after: windowSec });
  }
}

// ---------- OTP ----------
const otpHash = (purpose, email, code) =>
  crypto.createHmac('sha256', getJwtSecret()).update(`${purpose}|${email}|${code}`).digest('hex');

export async function issueOtp(sb, { purpose, email, userId = null }) {
  const since = new Date(Date.now() - OTP_COOLDOWN_MS).toISOString();
  const { data: recent, error: rErr } = await sb.from('auth_otps').select('id,created_at')
    .eq('purpose', purpose).eq('email', email).gte('created_at', since).limit(1);
  if (rErr) throw otpTableError(rErr);
  if (recent && recent.length) {
    throw new ApiError(429, 'OTP_COOLDOWN', 'Tunggu 60 detik sebelum meminta kode baru.', { retry_after: 60 });
  }
  await sb.from('auth_otps').update({ consumed_at: new Date().toISOString() })
    .eq('purpose', purpose).eq('email', email).is('consumed_at', null);
  const code = String(crypto.randomInt(100000, 1000000));
  const { error } = await sb.from('auth_otps').insert({
    purpose, email, user_id: userId ? String(userId) : null,
    code_hash: otpHash(purpose, email, code),
    expires_at: new Date(Date.now() + OTP_TTL_MS).toISOString()
  });
  if (error) throw otpTableError(error);
  return code;
}

function otpTableError(err) {
  if (isMissingTable(err)) {
    return new ApiError(503, 'MIGRATION_REQUIRED', 'Tabel keamanan belum dibuat. Jalankan migrasi supabase/migrations/20261210_auth_hardening.sql.');
  }
  console.error('OTP DB ERROR:', err);
  return new ApiError(500, 'SERVER_ERROR', 'Terjadi kesalahan pada server.');
}

export async function checkOtp(sb, { purpose, email, code }) {
  const { data: row, error } = await sb.from('auth_otps').select('*')
    .eq('purpose', purpose).eq('email', email).is('consumed_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw otpTableError(error);
  if (!row) throw new ApiError(400, 'OTP_INVALID', 'Kode salah atau sudah kedaluwarsa.');
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    throw new ApiError(429, 'OTP_LOCKED', 'Terlalu banyak salah memasukkan kode. Minta kode baru.');
  }
  // Hitung percobaan SEBELUM membandingkan, secara kondisional (attempts harus sama) —
  // percobaan paralel tidak bisa melewati batas OTP_MAX_ATTEMPTS.
  const { data: bumped } = await sb.from('auth_otps').update({ attempts: row.attempts + 1 }).eq('id', row.id).eq('attempts', row.attempts).select('id');
  if (!bumped || !bumped.length) throw new ApiError(429, 'OTP_LOCKED', 'Permintaan terlalu cepat. Coba lagi sebentar.');
  if (!safeEq(otpHash(purpose, email, code), row.code_hash)) {
    throw new ApiError(400, 'OTP_INVALID', 'Kode salah atau sudah kedaluwarsa.');
  }
  const { data: used } = await sb.from('auth_otps').update({ consumed_at: new Date().toISOString() })
    .eq('id', row.id).is('consumed_at', null).select('id');
  if (!used || !used.length) throw new ApiError(400, 'OTP_INVALID', 'Kode salah atau sudah kedaluwarsa.');
  return row;
}

// ---------- SESI & TOKEN ----------
export const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL || '7d';
const REFRESH_DAYS = 30;
const hashToken = t => crypto.createHash('sha256').update(t).digest('hex');

export async function createSession(sb, req, user, deviceId) {
  try {
    const refresh = crypto.randomBytes(48).toString('base64url');
    const { data, error } = await sb.from('auth_sessions').insert({
      user_id: String(user.id), refresh_hash: hashToken(refresh), device_id: deviceId || null,
      ip: clientIp(req), user_agent: userAgent(req),
      expires_at: new Date(Date.now() + REFRESH_DAYS * 86400000).toISOString()
    }).select('id').maybeSingle();
    if (error) throw error;
    return { sid: data.id, refresh };
  } catch (e) {
    if (!isMissingTable(e)) console.warn('createSession:', e.message);
    return { sid: null, refresh: null };
  }
}

export function signAccessToken(user, deviceIds, sid) {
  const uuid = user.uuid || user.uid || null;
  return jwt.sign({
    sub: user.id, uuid, uid: uuid, username: user.username, email: user.email || null,
    role: String(user.role || 'user').toLowerCase(), device_ids: deviceIds, ...(sid ? { sid } : {})
  }, getJwtSecret(), { expiresIn: ['admin', 'developer'].includes(String(user.role || '').toLowerCase()) ? (process.env.ADMIN_TOKEN_TTL || '12h') : ACCESS_TTL });
}

export async function rotateRefresh(sb, refreshToken) {
  const { data: s, error } = await sb.from('auth_sessions').select('*')
    .eq('refresh_hash', hashToken(String(refreshToken))).maybeSingle();
  if (error) throw otpTableError(error);
  if (!s || s.revoked_at || new Date(s.expires_at) < new Date()) {
    throw new ApiError(401, 'REFRESH_INVALID', 'Sesi berakhir. Silakan login ulang.');
  }
  const next = crypto.randomBytes(48).toString('base64url');
  // Rotasi atomik: hanya satu permintaan yang berhasil memakai refresh token yang sama.
  const { data: rot } = await sb.from('auth_sessions').update({ refresh_hash: hashToken(next), last_used_at: new Date().toISOString() }).eq('id', s.id).eq('refresh_hash', s.refresh_hash).select('id');
  if (!rot || !rot.length) throw new ApiError(401, 'REFRESH_INVALID', 'Sesi berakhir. Silakan login ulang.');
  return { session: s, refresh: next };
}

/** Verifikasi Bearer token + status sesi (jika ada sid). */
export async function authenticate(req, body, sb) {
  const h = String(req.headers?.authorization || '');
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : String(body?.token || '').trim();
  if (!token) throw new ApiError(401, 'AUTH_REQUIRED', 'Sesi token tidak ditemukan. Silakan login ulang.');
  let decoded;
  try { decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] }); }
  catch { throw new ApiError(401, 'TOKEN_INVALID', 'Token sesi tidak valid atau sudah kedaluwarsa.'); }
  if (decoded.sid) {
    const { data: s, error } = await sb.from('auth_sessions').select('revoked_at,expires_at').eq('id', decoded.sid).maybeSingle();
    if (!error && (!s || s.revoked_at || new Date(s.expires_at) < new Date())) {
      throw new ApiError(401, 'SESSION_REVOKED', 'Sesi telah berakhir. Silakan login ulang.');
    }
  }
  return decoded;
}

// ---------- AKTIVITAS ----------
export async function logActivity(sb, req, userId, event, meta = {}) {
  try {
    await sb.from('auth_activity').insert({ user_id: String(userId), event, ip: clientIp(req), user_agent: userAgent(req), meta });
  } catch (e) { /* best effort */ }
}

/** Jalankan tugas tambahan tanpa menghambat respons lebih dari `ms`. */
export function bestEffort(promise, ms = 5000) {
  return Promise.race([
    Promise.resolve(promise).catch(e => console.warn('bestEffort:', e.message)),
    new Promise(r => setTimeout(r, ms))
  ]);
}
