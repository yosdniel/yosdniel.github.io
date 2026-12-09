import crypto from 'crypto';

const API_REV = '2026-12-09-v4';
const DEFAULT_MIN_SCRIPT_VERSION = '2.2.0';

// In-Memory Fallback Release Data
let globalReleaseCache = {
  version: '2.3.5',
  min_version: DEFAULT_MIN_SCRIPT_VERSION,
  download_url: 'https://mindspace-id.vercel.app/sipgn-autofill.user.js',
  changelog: 'Pembaruan sistem keamanan, sinkronisasi nama SPPG & dukungan Force Update.'
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BACKUP_BYTES = 1_000_000;

/* ============================================================================
- HELPER UMUM & NORMALISASI DEVICE ID
- ============================================================================ */
function normalizeDeviceId(raw) {
  const clean = String(raw || '').trim().toUpperCase();
  if (!clean) return '';
  if (/^DEV[A-Z0-9]{8}$/.test(clean)) {
    return `DEV-${clean.slice(3, 7)}-${clean.slice(7)}`;
  }
  return clean;
}

function stripDeviceId(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function extractClientVersion(req, body = {}, query = {}) {
  const raw =
    query?.current_version ||
    query?.v ||
    body?.current_version ||
    body?.v ||
    body?.version ||
    req.headers?.['x-script-version'] ||
    '';
  return String(raw).trim().replace(/^v/i, '');
}

function isVersionOutdated(rawVersion, minVersion = DEFAULT_MIN_SCRIPT_VERSION) {
  const clean = String(rawVersion || '').trim().replace(/^v/i, '');
  if (!clean) return true; // Skrip lama tidak mengirim parameter versi

  const cur = clean.split('.').map(n => parseInt(n, 10) || 0);
  const min = String(minVersion || DEFAULT_MIN_SCRIPT_VERSION)
    .trim()
    .replace(/^v/i, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0);
  const len = Math.max(cur.length, min.length);

  for (let i = 0; i < len; i++) {
    const a = cur[i] || 0;
    const b = min[i] || 0;
    if (a < b) return true;
    if (a > b) return false;
  }
  return false;
}

async function getLatestReleaseConfig(supabaseUrl, supabaseKey) {
  let releaseData = { ...globalReleaseCache };
  try {
    const relRes = await fetch(`${supabaseUrl}/rest/v1/releases?select=*&order=created_at.desc&limit=1`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      cache: 'no-store'
    });
    if (relRes.ok) {
      const relData = await relRes.json();
      if (Array.isArray(relData) && relData.length > 0 && relData[0]?.version) {
        const row = relData[0];
        const minVerDb = String(
          row.min_version || row.minimum_version || row.minVersion || DEFAULT_MIN_SCRIPT_VERSION
        )
          .trim()
          .replace(/^v/i, '');

        releaseData = {
          ...row,
          version: String(row.version).trim().replace(/^v/i, ''),
          min_version: minVerDb || DEFAULT_MIN_SCRIPT_VERSION,
          download_url: String(row.download_url || globalReleaseCache.download_url).trim(),
          changelog: String(row.changelog || '').trim()
        };
        globalReleaseCache = releaseData;
      }
    }
  } catch (e) {
    console.error('[getLatestReleaseConfig Error]:', e);
  }
  return releaseData;
}

function calculateExpiryDate(currentExpStr, daysToAdd) {
  const hariIniWIB = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  let baseDate = new Date(hariIniWIB + 'T00:00:00');

  if (currentExpStr && /^\d{4}-\d{2}-\d{2}$/.test(currentExpStr)) {
    const curDate = new Date(currentExpStr + 'T00:00:00');
    if (curDate > baseDate) {
      baseDate = curDate;
    }
  }

  baseDate.setDate(baseDate.getDate() + Number(daysToAdd));
  const yyyy = baseDate.getFullYear();
  const mm = String(baseDate.getMonth() + 1).padStart(2, '0');
  const dd = String(baseDate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function hitungHargaFinalPaket(pkg) {
  if (!pkg) return 0;
  const hargaNormal = Number(pkg.harga || pkg.price || 0);
  const discType = pkg.discount_type || 'none';
  const discVal = Number(pkg.discount_value || 0);
  const discUntil = pkg.discount_until || null;

  if (discUntil && /^\d{4}-\d{2}-\d{2}$/.test(discUntil)) {
    const hariIniWIB = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    if (hariIniWIB > discUntil) {
      return hargaNormal;
    }
  }

  if (discType === 'percent' && discVal > 0) {
    const potongan = Math.round((hargaNormal * discVal) / 100);
    return Math.max(0, hargaNormal - potongan);
  } else if (discType === 'nominal' && discVal > 0) {
    return Math.max(0, hargaNormal - discVal);
  } else if (pkg.final_price !== undefined && pkg.final_price !== null) {
    return Number(pkg.final_price);
  }

  return hargaNormal;
}

function nowWIBTimestamp() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).replace(' ', 'T');
}

/* ============================================================================
- JWT VERIFICATION
- ============================================================================ */
function extractToken(req, body = {}, query = {}) {
  const authHeader = String(req.headers?.authorization || '');
  return authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : String(body?.token || query?.token || '').trim();
}

function parseJwt(req, body = {}, query = {}) {
  const token = extractToken(req, body, query);
  if (!token || token.split('.').length !== 3) return { payload: null, verified: false };

  try {
    const [h, p, s] = token.split('.');
    const payload = JSON.parse(Buffer.from(p.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));

    if (payload.exp && typeof payload.exp === 'number' && payload.exp <= Math.floor(Date.now() / 1000)) {
      return { payload: null, verified: false };
    }

    const secret = process.env.JWT_SECRET || process.env.EMAIL_PASS || process.env.SMTP_PASS || 'MINDSTUDIO2026';
    const header = JSON.parse(Buffer.from(h.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (header.alg !== 'HS256') return { payload: null, verified: false };

    const expected = crypto.createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(s));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { payload: null, verified: false };
    return { payload, verified: true };
  } catch {
    return { payload: null, verified: false };
  }
}

function jwtUserId(payload) {
  if (!payload) return null;
  return String(payload.sub || payload.user_id || payload.userId || payload.id || '').trim() || null;
}

/* ============================================================================
- ADMIN GUARD
- ============================================================================ */
function requireAdmin(req, res, actionName) {
  const key = process.env.ADMIN_API_KEY;
  if (!key) {
    console.warn(`[SECURITY] ADMIN_API_KEY belum diset. Action admin "${actionName}" terbuka untuk publik.`);
    return true;
  }
  const given = String(req.headers?.['x-admin-key'] || '');
  const a = Buffer.from(key);
  const b = Buffer.from(given);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  res.status(401).json({ success: false, error: 'Akses admin ditolak.' });
  return false;
}

/* ============================================================================
- DEVICE / AKUN
- ============================================================================ */
function normalizeDeviceArray(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      list = Array.isArray(parsed) ? parsed : [raw];
    } catch {
      list = [raw];
    }
  }
  return [...new Set(list.map(v => normalizeDeviceId(v)).filter(Boolean))];
}

function deviceMatchesList(devList, targetDevId) {
  const normTarget = normalizeDeviceId(targetDevId);
  const stripTarget = stripDeviceId(targetDevId);
  return devList.some(d => normalizeDeviceId(d) === normTarget || stripDeviceId(d) === stripTarget);
}

async function findLicenseByDevice(supabaseUrl, supabaseKey, rawDeviceId) {
  const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
  const normDev = normalizeDeviceId(rawDeviceId);
  const stripDev = stripDeviceId(rawDeviceId);

  const candidates = [...new Set([normDev, stripDev, String(rawDeviceId || '').trim().toUpperCase()].filter(Boolean))];
  if (candidates.length === 0) return null;

  let lastError = null;

  for (const candidate of candidates) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/licenses?device_id=eq.${encodeURIComponent(candidate)}&select=*&limit=1`,
      { method: 'GET', headers, cache: 'no-store' }
    );

    if (!res.ok) {
      lastError = await res.text();
      continue;
    }

    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      return rows[0];
    }
  }

  if (lastError) {
    throw new Error(`Supabase licenses query failed: ${lastError}`);
  }

  return null;
}

async function resolveOwnerAccountByDevice(supabaseUrl, supabaseKey, rawDeviceId, candidateUserId = null) {
  const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
  const normDev = normalizeDeviceId(rawDeviceId);
  const stripDev = stripDeviceId(rawDeviceId);

  // 1. Jika ada kandidat user_id (UUID id atau uid), cek baris akunnya langsung
  if (candidateUserId && UUID_RE.test(String(candidateUserId))) {
    try {
      const uRes = await fetch(
        `${supabaseUrl}/rest/v1/user_accounts?or=(id.eq.${encodeURIComponent(candidateUserId)},uid.eq.${encodeURIComponent(candidateUserId)})&select=*&limit=1`,
        { headers, cache: 'no-store' }
      );
      if (uRes.ok) {
        const uData = await uRes.json();
        if (Array.isArray(uData) && uData.length > 0) {
          const acc = uData[0];
          const devList = normalizeDeviceArray(acc.device_ids ?? acc.device_id);
          if (deviceMatchesList(devList, normDev)) {
            return acc;
          }
        }
      }
    } catch {}
  }

  // 2. Cari akun berdasarkan JSONB device_ids
  for (const candidate of [...new Set([normDev, stripDev].filter(Boolean))]) {
    try {
      const jsonFilter = encodeURIComponent(JSON.stringify([candidate]));
      const resArr = await fetch(
        `${supabaseUrl}/rest/v1/user_accounts?device_ids=cs.${jsonFilter}&select=*&limit=1`,
        { headers, cache: 'no-store' }
      );
      if (resArr.ok) {
        const dataArr = await resArr.json();
        if (Array.isArray(dataArr) && dataArr.length > 0) {
          return dataArr[0];
        }
      }
    } catch {}
  }

  // 3. Fallback: cari berdasarkan kolom tunggal device_id
  for (const candidate of [...new Set([normDev, stripDev].filter(Boolean))]) {
    try {
      const resSingle = await fetch(
        `${supabaseUrl}/rest/v1/user_accounts?device_id=eq.${encodeURIComponent(candidate)}&select=*&limit=1`,
        { headers, cache: 'no-store' }
      );
      if (resSingle.ok) {
        const dataSingle = await resSingle.json();
        if (Array.isArray(dataSingle) && dataSingle.length > 0) {
          return dataSingle[0];
        }
      }
    } catch {}
  }

  return null;
}

async function userOwnsDevice(supabaseUrl, supabaseKey, rawDeviceId, uid) {
  if (!uid) return false;
  const owner = await resolveOwnerAccountByDevice(supabaseUrl, supabaseKey, rawDeviceId, uid);
  if (!owner) return false;
  return String(owner.id) === String(uid) || String(owner.uid) === String(uid);
}

/* ============================================================================
- AKSES BACKUP: hanya pemilik device (user) dan developer
- ============================================================================ */
function backupActor(req, body, query) {
  const adminKey = process.env.ADMIN_API_KEY;
  if (adminKey && String(req.headers?.['x-admin-key'] || '') === adminKey) return { uid: null, isDeveloper: true };
  const { payload, verified } = parseJwt(req, body, query);
  const uid = verified ? jwtUserId(payload) : null;
  if (!uid) return null;
  return { uid, isDeveloper: String(payload.role || '').toLowerCase() === 'developer' };
}

async function listOwnedDevices(supabaseUrl, supabaseKey, uid) {
  if (!uid || !UUID_RE.test(String(uid))) return [];
  const r = await fetch(
    `${supabaseUrl}/rest/v1/user_accounts?or=(id.eq.${encodeURIComponent(uid)},uid.eq.${encodeURIComponent(uid)})&select=device_ids,device_id&limit=1`,
    { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }, cache: 'no-store' }
  );
  if (!r.ok) return [];
  const rows = await r.json();
  const acc = Array.isArray(rows) ? rows[0] : null;
  return acc ? normalizeDeviceArray(acc.device_ids ?? acc.device_id) : [];
}

/* ============================================================================
- TRANSAKSI + LISENSI
- ============================================================================ */
async function catatTransaksiDanLisensi(
  supabaseUrl,
  supabaseKey,
  deviceId,
  paketHari,
  nominal = 0,
  clientName = 'User QRIS / Voucher',
  sppgName = '',
  candidateUserId = null,
  reffId = null
) {
  if (!supabaseUrl || !supabaseKey || !deviceId) return null;
  const cleanDevId = normalizeDeviceId(deviceId);
  const H = (extra = {}) => ({ apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, ...extra });

  try {
    let finalNominal = Number(nominal);
    if (!finalNominal || finalNominal <= 0) {
      const pRes = await fetch(`${supabaseUrl}/rest/v1/packages?hari=eq.${Number(paketHari)}&select=*`, {
        headers: H(),
        cache: 'no-store'
      });
      const pData = pRes.ok ? await pRes.json() : [];
      if (Array.isArray(pData) && pData.length > 0) {
        finalNominal = hitungHargaFinalPaket(pData[0]);
      } else {
        finalNominal = Number(paketHari) === 30 ? 50000 : 25000;
      }
    }

    // 1. Catat Transaksi (cek duplikat reff_id lebih dulu agar idempotent)
    if (reffId) {
      const dupCheck = await fetch(
        `${supabaseUrl}/rest/v1/transactions?reff_id=eq.${encodeURIComponent(reffId)}&select=id&limit=1`,
        { headers: H(), cache: 'no-store' }
      );
      if (dupCheck.ok) {
        const dupRows = await dupCheck.json();
        if (Array.isArray(dupRows) && dupRows.length > 0) {
          const dupLic = await findLicenseByDevice(supabaseUrl, supabaseKey, cleanDevId);
          return dupLic ? { ...dupLic, duplicate: true } : { duplicate: true };
        }
      }
    }

    const trxBody = {
      device_id: cleanDevId,
      amount: finalNominal,
      paket_hari: Number(paketHari),
      status: 'success',
      ...(reffId ? { reff_id: reffId } : {})
    };

    await fetch(`${supabaseUrl}/rest/v1/transactions`, {
      method: 'POST',
      headers: H({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(trxBody)
    });

    // 2. Cek Lisensi Eksisting & Pemilik Akun (user_accounts)
    const activeLicense = await findLicenseByDevice(supabaseUrl, supabaseKey, cleanDevId);
    const targetDeviceRecordId = activeLicense?.device_id || cleanDevId;
    const ownerAccount = await resolveOwnerAccountByDevice(supabaseUrl, supabaseKey, targetDeviceRecordId, candidateUserId);
    const resolvedUserId = activeLicense?.user_id || ownerAccount?.id || null;

    const expDateNew = calculateExpiryDate(activeLicense?.exp_date, paketHari);
    const nonce = Math.floor(Math.random() * 16777215).toString(16).toUpperCase();
    const payload = `${expDateNew}|${targetDeviceRecordId}|AutoPayment|MINDSTUDIO2026|${nonce}`;
    const licenseKeyNew = `MIND-${Buffer.from(payload).toString('base64').split('').reverse().join('')}`;

    const bodyPayload = {
      exp_date: expDateNew,
      license_key: licenseKeyNew,
      status: 'active',
      updated_at: nowWIBTimestamp()
    };

    if (resolvedUserId) bodyPayload.user_id = resolvedUserId;
    if (sppgName) bodyPayload.sppg_name = sppgName;

    if (activeLicense) {
      const updateRes = await fetch(
        `${supabaseUrl}/rest/v1/licenses?device_id=eq.${encodeURIComponent(targetDeviceRecordId)}`,
        {
          method: 'PATCH',
          headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
          body: JSON.stringify(bodyPayload),
          cache: 'no-store'
        }
      );
      if (!updateRes.ok) {
        console.error('[Update License Error]:', await updateRes.text());
        return null;
      }
      const updatedData = await updateRes.json();
      return Array.isArray(updatedData) && updatedData.length > 0
        ? updatedData[0]
        : { exp_date: expDateNew, user_id: resolvedUserId };
    } else {
      bodyPayload.device_id = cleanDevId;
      bodyPayload.client_name = ownerAccount?.username || clientName;

      const insertRes = await fetch(`${supabaseUrl}/rest/v1/licenses`, {
        method: 'POST',
        headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify(bodyPayload),
        cache: 'no-store'
      });
      if (!insertRes.ok) {
        console.error('[Insert License Error]:', await insertRes.text());
        return null;
      }
      const insertedData = await insertRes.json();
      return Array.isArray(insertedData) && insertedData.length > 0
        ? insertedData[0]
        : { exp_date: expDateNew, user_id: resolvedUserId };
    }
  } catch (err) {
    console.error('[Catat Transaksi Error]:', err);
    return null;
  }
}

function parseReffId(reffId) {
  if (!reffId || typeof reffId !== 'string' || !reffId.includes('__')) {
    return { deviceId: null, paketHari: 7 };
  }
  const parts = reffId.split('__');
  let deviceId = null;
  let paketHari = 7;

  if (parts.length >= 3) {
    deviceId = normalizeDeviceId(parts[1]);
    if (!isNaN(parts[2])) {
      paketHari = Number(parts[2]);
    }
  }
  return { deviceId, paketHari };
}

async function fetchTokopayStatus(merchantId, secretKey, reffId) {
  const signature = crypto.createHash('md5').update(`${merchantId}${secretKey}${reffId}`).digest('hex');
  const r = await fetch(
    `https://api.tokopay.id/v1/order/status?merchant=${merchantId}&secret=${secretKey}&reff_id=${encodeURIComponent(reffId)}&ref_id=${encodeURIComponent(reffId)}&signature=${signature}`,
    { cache: 'no-store' }
  );
  const data = await r.json();
  const inner = data?.data?.data || data?.data || data;
  const status = String(inner?.status || inner?.raw_status || data?.status || '').toLowerCase();
  const paid = status === 'success' || status === 'paid' || status === 'completed' || data?.is_paid === true;
  return { paid, inner, raw: data, nominal: Number(inner?.total_bayar || inner?.nominal || 0) };
}

/* ============================================================================
- HANDLER UTAMA
- ============================================================================ */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Admin-Key, X-MS-Integrity, X-Script-Version'
  );

  if (req.method === 'OPTIONS') return res.status(200).end();

  const SUPABASE_URL = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const SUPABASE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ api_rev: API_REV, error: 'Konfigurasi Supabase URL atau Service Key belum diatur di server Vercel.' });
  }

  const H = (extra = {}) => ({ apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, ...extra });

  const { query = {}, body = {} } = req;
  const action = query.action || body?.action;
  const reff_id = query.reff_id || query.ref_id || body?.reff_id || body?.ref_id;
  const device_id = query.device_id || body?.device_id;
  const sppg_name = body?.sppg_name || query?.sppg_name;
  let paket_hari = query.paket_hari || body?.paket_hari;

  const { payload: jwtPayload } = parseJwt(req, body, query);
  const jwtUid = jwtUserId(jwtPayload);
  const candidateUserId = jwtUid || String(body?.user_id || query?.user_id || '').trim() || null;
  const clientVersion = extractClientVersion(req, body, query);

  // ==========================================
  // GET RELEASE METADATA / CHECK VERSION
  // ==========================================
  if (action === 'get_release' || action === 'check_version') {
    const releaseData = await getLatestReleaseConfig(SUPABASE_URL, SUPABASE_KEY);
    const minRequired = releaseData.min_version || DEFAULT_MIN_SCRIPT_VERSION;
    const forceUpdate = isVersionOutdated(clientVersion, minRequired);

    return res.status(200).json({
      api_rev: API_REV,
      success: true,
      version: releaseData.version,
      min_version: minRequired,
      download_url: releaseData.download_url,
      changelog: releaseData.changelog,
      force_update: forceUpdate,
      release: {
        ...releaseData,
        force_update: forceUpdate,
        min_version: minRequired
      }
    });
  }

  // ==========================================
  // GLOBAL DATABASE MINIMUM VERSION GUARD (FORCE UPDATE)
  // ==========================================
  const protectedClientActions = [
    'check_license',
    'check_status',
    'link_device',
    'register_sppg',
    'save_backup',
    'get_backup',
    'delete_backup',
    'claim_voucher',
    'redeem_voucher'
  ];

  if (protectedClientActions.includes(action)) {
    const releaseData = await getLatestReleaseConfig(SUPABASE_URL, SUPABASE_KEY);
    const minRequired = releaseData.min_version || DEFAULT_MIN_SCRIPT_VERSION;

    if (isVersionOutdated(clientVersion, minRequired)) {
      const pesanUpdate = `Versi skrip Anda (${clientVersion ? 'v' + clientVersion : 'versi lama'}) sudah usang. Wajib update minimal ke v${minRequired} (Terbaru: v${releaseData.version}) di ${releaseData.download_url} lalu muat ulang halaman.`;
      return res.status(200).json({
        api_rev: API_REV,
        success: false,
        valid: false,
        status: 'blocked',
        force_update: true,
        min_version: minRequired,
        latest_version: releaseData.version,
        download_url: releaseData.download_url,
        error: pesanUpdate,
        reason: pesanUpdate,
        msg: pesanUpdate,
        message: pesanUpdate
      });
    }
  }

  // ==========================================
  // GET ALL LICENSES (ADMIN)
  // ==========================================
  if (action === 'get_all_licenses') {
    if (!requireAdmin(req, res, action)) return;
    try {
      const licRes = await fetch(`${SUPABASE_URL}/rest/v1/licenses?select=*`, {
        headers: H(),
        cache: 'no-store'
      });
      const licenses = licRes.ok ? await licRes.json() : [];
      return res.status(200).json({ api_rev: API_REV, licenses: Array.isArray(licenses) ? licenses : [] });
    } catch {
      return res.status(200).json({ api_rev: API_REV, licenses: [] });
    }
  }

  // ==========================================
  // GET PACKAGES
  // ==========================================
  if (action === 'get_packages') {
    const defaultPackages = [
      { hari: 7, harga: 25000, nama: 'Paket 7 Hari', discount_type: 'none', discount_value: 0, discount_until: null, final_price: 25000 },
      { hari: 30, harga: 50000, nama: 'Paket 30 Hari', discount_type: 'none', discount_value: 0, discount_until: null, final_price: 50000 }
    ];

    try {
      const pkgRes = await fetch(`${SUPABASE_URL}/rest/v1/packages?select=*`, {
        headers: H(),
        cache: 'no-store'
      });
      if (pkgRes.ok) {
        const dbPackages = await pkgRes.json();
        if (Array.isArray(dbPackages) && dbPackages.length > 0) {
          dbPackages.sort((a, b) => Number(a.hari || a.days || 0) - Number(b.hari || b.days || 0));
          const formattedPkgs = dbPackages.map(p => ({
            ...p,
            hari: p.hari || p.days,
            harga: p.harga || p.price,
            nama: p.nama || p.name,
            final_price: hitungHargaFinalPaket(p)
          }));
          return res.status(200).json({ api_rev: API_REV, packages: formattedPkgs });
        }
      }
    } catch {}

    return res.status(200).json({ api_rev: API_REV, packages: defaultPackages });
  }

  // ==========================================
  // GET STATS (ADMIN)
  // ==========================================
  if (action === 'get_stats') {
    if (!requireAdmin(req, res, action)) return;
    try {
      const resTrans = await fetch(`${SUPABASE_URL}/rest/v1/transactions?select=*`, {
        headers: H(),
        cache: 'no-store'
      });
      const transactions = resTrans.ok ? await resTrans.json() : [];
      const listTrans = Array.isArray(transactions) ? transactions : [];

      const nowWIB = new Date();
      const hariIniStr = nowWIB.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

      let harian = 0, mingguan = 0, bulanan = 0;
      let chartHarian = [0, 0, 0, 0, 0, 0, 0];

      const datesArray = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        datesArray.push(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }));
      }

      listTrans.forEach(t => {
        const tDate = (t.created_at || '').slice(0, 10);
        const amount = Number(t.amount || 0);

        if (tDate === hariIniStr) harian += amount;
        if (tDate.slice(0, 7) === hariIniStr.slice(0, 7)) bulanan += amount;

        if (datesArray.includes(tDate)) {
          mingguan += amount;
          const idx = datesArray.indexOf(tDate);
          chartHarian[idx] += amount;
        }
      });

      return res.status(200).json({ api_rev: API_REV, harian, mingguan, bulanan, chart_harian: chartHarian });
    } catch {
      return res.status(200).json({ api_rev: API_REV, harian: 0, mingguan: 0, bulanan: 0, chart_harian: [0, 0, 0, 0, 0, 0, 0] });
    }
  }

  // ==========================================
  // CHECK LICENSE / CHECK STATUS & DEVICE LINK STATUS
  // ==========================================
  if (action === 'check_license' || action === 'check_status') {
    const releaseData = await getLatestReleaseConfig(SUPABASE_URL, SUPABASE_KEY);
    const minRequired = releaseData.min_version || DEFAULT_MIN_SCRIPT_VERSION;

    if (!device_id) {
      return res.status(200).json({
        api_rev: API_REV,
        valid: false,
        min_version: minRequired,
        msg: 'Device ID tidak ditemukan.',
        message: 'Device ID tidak ditemukan.'
      });
    }
    const cleanDevId = normalizeDeviceId(device_id);

    try {
      const lic = await findLicenseByDevice(SUPABASE_URL, SUPABASE_KEY, cleanDevId);
      const ownerAccount = await resolveOwnerAccountByDevice(SUPABASE_URL, SUPABASE_KEY, cleanDevId, candidateUserId);
      let resolvedUserId = lic?.user_id || ownerAccount?.id || null;

      // Auto-heal: isi user_id di licenses jika sudah ditautkan di user_accounts
      if (lic && !lic.user_id && ownerAccount?.id) {
        try {
          await fetch(`${SUPABASE_URL}/rest/v1/licenses?device_id=eq.${encodeURIComponent(lic.device_id)}`, {
            method: 'PATCH',
            headers: H({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
            body: JSON.stringify({ user_id: ownerAccount.id, updated_at: nowWIBTimestamp() })
          });
          resolvedUserId = ownerAccount.id;
        } catch {}
      }

      const ownerProfile = ownerAccount ? {
        id: ownerAccount.id,
        uid: ownerAccount.uid || null,
        username: ownerAccount.username || null,
        email: ownerAccount.email || null
      } : null;

      const isLinked = Boolean(resolvedUserId);
      const isLinkedToCurrentUser = Boolean(
        candidateUserId &&
        (String(resolvedUserId) === String(candidateUserId) || String(ownerProfile?.uid) === String(candidateUserId))
      );

      const linkPayload = {
        api_rev: API_REV,
        min_version: minRequired,
        latest_version: releaseData.version,
        registered: Boolean(lic),
        user_id: resolvedUserId,
        is_linked: candidateUserId ? isLinkedToCurrentUser : isLinked,
        is_linked_any: isLinked,
        owner: ownerProfile,
        linked_username: ownerProfile?.username || null
      };

      const reply = (payload) => res.status(200).json({ ...payload, message: payload.msg, ...linkPayload });

      if (!lic) {
        return reply({ valid: false, status: 'unregistered', msg: 'Device ID belum terdaftar.' });
      }
      if (lic.status === 'revoked') {
        return reply({ valid: false, status: 'revoked', exp_date: lic.exp_date || null, msg: 'Akses perangkat dicabut.' });
      }
      if (lic.status === 'hold') {
        return reply({ valid: false, status: 'hold', exp_date: lic.exp_date || null, msg: 'Akses ditangguhkan.' });
      }

      const hariIniWIB = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
      if (lic.exp_date && lic.exp_date < hariIniWIB) {
        return reply({ valid: false, status: 'expired', exp_date: lic.exp_date, msg: 'Masa aktif habis.' });
      }

      return reply({
        valid: true,
        status: 'active',
        exp_date: lic.exp_date,
        sppg_name: lic.sppg_name || '',
        msg: ''
      });
    } catch (e) {
      console.error('[check_license Error]:', e);
      return res.status(200).json({
        api_rev: API_REV,
        valid: false,
        status: 'error',
        msg: 'Gagal verifikasi lisensi.',
        message: 'Gagal verifikasi lisensi.',
        debug_error: String(e?.message || e)
      });
    }
  }

  // ==========================================
  // GET BACKUP (CLOUD — sesuai kolom: device_id, backup_data, updated_at)
  // ==========================================
  if (action === 'get_backup') {
    if (!device_id) return res.status(400).json({ success: false, error: 'Device ID wajib diisi.' });
    const actor = backupActor(req, body, query);
    if (!actor) return res.status(401).json({ success: false, error: 'Sesi login tidak valid. Silakan login ulang.' });
    const cleanDevId = normalizeDeviceId(device_id);

    if (!actor.isDeveloper && !(await userOwnsDevice(SUPABASE_URL, SUPABASE_KEY, cleanDevId, actor.uid))) {
      return res.status(403).json({ success: false, error: 'Perangkat ini tidak tertaut ke akun Anda.' });
    }

    try {
      const bRes = await fetch(
        `${SUPABASE_URL}/rest/v1/backups?device_id=eq.${encodeURIComponent(cleanDevId)}&select=backup_data,updated_at&limit=1`,
        { headers: H(), cache: 'no-store' }
      );
      if (!bRes.ok) {
        return res.status(500).json({ success: false, error: 'Gagal membaca backup dari database.' });
      }
      const rows = await bRes.json();
      const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;

      if (!row) return res.status(404).json({ success: false, error: 'Backup cloud kosong.' });

      return res.status(200).json({
        success: true,
        device_id: cleanDevId,
        backup_data: row.backup_data,
        updated_at: row.updated_at,
        created_at: row.updated_at
      });
    } catch {
      return res.status(500).json({ success: false, error: 'Gagal membaca backup dari database.' });
    }
  }

  // ==========================================
  // LIST BACKUP (user: device miliknya saja, developer: semua)
  // ==========================================
  if (action === 'list_backups') {
    const actor = backupActor(req, body, query);
    if (!actor) return res.status(401).json({ success: false, error: 'Sesi login tidak valid. Silakan login ulang.' });
    try {
      let filter = '';
      if (!actor.isDeveloper) {
        const devs = await listOwnedDevices(SUPABASE_URL, SUPABASE_KEY, actor.uid);
        if (devs.length === 0) return res.status(200).json({ success: true, backups: [] });
        filter = `&device_id=in.(${devs.map(d => `"${d.replace(/"/g, '')}"`).join(',')})`;
      }
      const lRes = await fetch(
        `${SUPABASE_URL}/rest/v1/backups?select=device_id,updated_at&order=updated_at.desc&limit=500${filter}`,
        { headers: H(), cache: 'no-store' }
      );
      if (!lRes.ok) return res.status(500).json({ success: false, error: 'Gagal membaca daftar backup.' });
      return res.status(200).json({ success: true, is_developer: actor.isDeveloper, backups: await lRes.json() });
    } catch {
      return res.status(500).json({ success: false, error: 'Gagal membaca daftar backup.' });
    }
  }

  // ==========================================
  // POST REQUEST HANDLERS
  // ==========================================
  if (req.method === 'POST') {
    // 0a. LINK DEVICE KE AKUN
    if (body.action === 'link_device') {
      const devId = normalizeDeviceId(body.device_id);
      if (!devId) return res.status(400).json({ success: false, error: 'Device ID wajib diisi.' });
      if (!jwtUid) return res.status(401).json({ success: false, error: 'Sesi login tidak valid. Silakan login ulang.' });

      try {
        const accRes = await fetch(
          `${SUPABASE_URL}/rest/v1/user_accounts?or=(id.eq.${encodeURIComponent(jwtUid)},uid.eq.${encodeURIComponent(jwtUid)})&select=*&limit=1`,
          { headers: H(), cache: 'no-store' }
        );
        if (!accRes.ok) {
          return res.status(500).json({ success: false, error: 'Gagal membaca data akun MindHUB.' });
        }
        const accData = await accRes.json();
        const acc = Array.isArray(accData) && accData.length > 0 ? accData[0] : null;
        if (!acc) return res.status(404).json({ success: false, error: 'Akun MindHUB tidak ditemukan.' });

        const currentOwner = await resolveOwnerAccountByDevice(SUPABASE_URL, SUPABASE_KEY, devId, null);
        if (currentOwner && String(currentOwner.id) !== String(acc.id)) {
          return res.status(409).json({ success: false, error: 'Device ID ini sudah tertaut ke akun lain.' });
        }

        const devList = normalizeDeviceArray(acc.device_ids ?? acc.device_id);
        if (!deviceMatchesList(devList, devId)) devList.push(devId);

        const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/user_accounts?id=eq.${encodeURIComponent(acc.id)}`, {
          method: 'PATCH',
          headers: H({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ device_ids: devList, device_id: devId })
        });
        if (!patchRes.ok) {
          return res.status(500).json({ success: false, error: 'Gagal menyimpan tautan perangkat ke akun.' });
        }

        const licPatch = { user_id: acc.id, updated_at: nowWIBTimestamp() };
        const sppg = String(body.sppg_name || '').trim().slice(0, 120);
        if (sppg) licPatch.sppg_name = sppg;

        const existingLic = await findLicenseByDevice(SUPABASE_URL, SUPABASE_KEY, devId);
        if (existingLic) {
          await fetch(`${SUPABASE_URL}/rest/v1/licenses?device_id=eq.${encodeURIComponent(existingLic.device_id)}`, {
            method: 'PATCH',
            headers: H({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
            body: JSON.stringify(licPatch)
          });
        }

        return res.status(200).json({
          success: true,
          linked: true,
          user_id: acc.id,
          account_id: acc.id,
          message: 'Perangkat berhasil ditautkan.'
        });
      } catch {
        return res.status(500).json({ success: false, error: 'Gagal menautkan perangkat.' });
      }
    }

    // 0b. REGISTER NAMA SPPG
    if (body.action === 'register_sppg') {
      const devId = normalizeDeviceId(body.device_id);
      const nama = String(body.sppg_name || '').trim().slice(0, 120);
      if (!devId || !nama) return res.status(400).json({ success: false, error: 'Device ID dan nama SPPG wajib diisi.' });
      if (!jwtUid) return res.status(401).json({ success: false, error: 'Sesi login tidak valid.' });

      if (!(await userOwnsDevice(SUPABASE_URL, SUPABASE_KEY, devId, jwtUid))) {
        return res.status(403).json({ success: false, error: 'Perangkat ini tidak tertaut ke akun Anda.' });
      }

      try {
        const existingLic = await findLicenseByDevice(SUPABASE_URL, SUPABASE_KEY, devId);
        const targetDev = existingLic?.device_id || devId;
        const upd = await fetch(`${SUPABASE_URL}/rest/v1/licenses?device_id=eq.${encodeURIComponent(targetDev)}`, {
          method: 'PATCH',
          headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
          body: JSON.stringify({ sppg_name: nama, updated_at: nowWIBTimestamp() })
        });
        if (!upd.ok) {
          return res.status(500).json({ success: false, error: 'Gagal memperbarui nama SPPG di database.' });
        }
        const rows = await upd.json();
        return res.status(200).json({ success: true, sppg_name: nama, registered: Array.isArray(rows) && rows.length > 0 });
      } catch {
        return res.status(500).json({ success: false, error: 'Gagal menyimpan nama SPPG.' });
      }
    }

    // 0c. SAVE BACKUP (CLOUD — sesuai kolom: device_id, backup_data, updated_at)
    if (body.action === 'save_backup') {
      const devId = normalizeDeviceId(body.device_id);
      if (!devId) return res.status(400).json({ success: false, error: 'Device ID wajib diisi.' });
      const actor = backupActor(req, body, query);
      if (!actor || !actor.uid) return res.status(401).json({ success: false, error: 'Sesi login tidak valid. Silakan login ulang.' });
      if (!body.backup_data || typeof body.backup_data !== 'object') {
        return res.status(400).json({ success: false, error: 'Data backup tidak valid.' });
      }

      const serialized = JSON.stringify(body.backup_data);
      if (serialized.length > MAX_BACKUP_BYTES) {
        return res.status(413).json({ success: false, error: 'Ukuran backup terlalu besar.' });
      }

      if (!(await userOwnsDevice(SUPABASE_URL, SUPABASE_KEY, devId, actor.uid))) {
        return res.status(403).json({ success: false, error: 'Perangkat ini tidak tertaut ke akun Anda.' });
      }

      try {
        const up = await fetch(`${SUPABASE_URL}/rest/v1/backups?on_conflict=device_id`, {
          method: 'POST',
          headers: H({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
          body: JSON.stringify({
            device_id: devId,
            backup_data: body.backup_data,
            updated_at: new Date().toISOString()
          })
        });
        if (!up.ok) {
          return res.status(500).json({ success: false, error: 'Gagal menyimpan backup ke database.' });
        }
        return res.status(200).json({ success: true, message: 'Backup berhasil disimpan ke cloud.' });
      } catch {
        return res.status(500).json({ success: false, error: 'Gagal menyimpan backup ke database.' });
      }
    }

    // 0d. DELETE BACKUP (pemilik device / developer)
    if (body.action === 'delete_backup') {
      const devId = normalizeDeviceId(body.device_id);
      if (!devId) return res.status(400).json({ success: false, error: 'Device ID wajib diisi.' });
      const actor = backupActor(req, body, query);
      if (!actor) return res.status(401).json({ success: false, error: 'Sesi login tidak valid. Silakan login ulang.' });
      if (!actor.isDeveloper && !(await userOwnsDevice(SUPABASE_URL, SUPABASE_KEY, devId, actor.uid))) {
        return res.status(403).json({ success: false, error: 'Perangkat ini tidak tertaut ke akun Anda.' });
      }
      try {
        const d = await fetch(`${SUPABASE_URL}/rest/v1/backups?device_id=eq.${encodeURIComponent(devId)}`, {
          method: 'DELETE',
          headers: H({ Prefer: 'return=minimal' })
        });
        if (!d.ok) return res.status(500).json({ success: false, error: 'Gagal menghapus backup.' });
        return res.status(200).json({ success: true, message: 'Backup dihapus.' });
      } catch {
        return res.status(500).json({ success: false, error: 'Gagal menghapus backup.' });
      }
    }

    // 1. UPDATE RELEASE (ADMIN)
    if (body.action === 'update_release') {
      if (!requireAdmin(req, res, 'update_release')) return;
      const { version, min_version, download_url, changelog } = body;
      if (!version || !download_url) {
        return res.status(400).json({ error: 'Versi dan URL Download wajib diisi.' });
      }

      const cleanVer = String(version).trim().replace(/^v/i, '');
      const cleanMinVer = String(min_version || cleanVer).trim().replace(/^v/i, '');

      globalReleaseCache = {
        version: cleanVer,
        min_version: cleanMinVer,
        download_url: String(download_url).trim(),
        changelog: String(changelog || '').trim()
      };

      try {
        const insertPayload = {
          version: globalReleaseCache.version,
          min_version: globalReleaseCache.min_version,
          download_url: globalReleaseCache.download_url,
          changelog: globalReleaseCache.changelog,
          created_at: nowWIBTimestamp(),
          updated_at: nowWIBTimestamp()
        };

        let relRes = await fetch(`${SUPABASE_URL}/rest/v1/releases`, {
          method: 'POST',
          headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
          body: JSON.stringify(insertPayload)
        });

        // Fallback otomatis jika kolom min_version belum ditambahkan di tabel releases Supabase
        if (!relRes.ok) {
          delete insertPayload.min_version;
          relRes = await fetch(`${SUPABASE_URL}/rest/v1/releases`, {
            method: 'POST',
            headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
            body: JSON.stringify(insertPayload)
          });
        }

        if (!relRes.ok) {
          return res.status(500).json({ error: 'Gagal menyimpan rilis ke database.' });
        }

        return res.status(200).json({
          success: true,
          message: `Release v${globalReleaseCache.version} (Min: v${globalReleaseCache.min_version}) berhasil diterbitkan!`
        });
      } catch {
        return res.status(500).json({ error: 'Gagal menyimpan rilis ke database.' });
      }
    }

    // 2. GENERATE VOUCHER (ADMIN) — sesuai kolom vouchers (tanpa created_at)
    if (body.action === 'generate_voucher') {
      if (!requireAdmin(req, res, 'generate_voucher')) return;
      const targetDevId = normalizeDeviceId(body.device_id);
      const durationDays = Number(body.duration_days || 7);

      if (!targetDevId) return res.status(400).json({ error: 'Device ID wajib disertakan.' });

      const randomCodePart = crypto.randomBytes(4).toString('hex').toUpperCase();
      const voucherCode = `MIND-${durationDays}D-${randomCodePart}`;

      try {
        const vIns = await fetch(`${SUPABASE_URL}/rest/v1/vouchers`, {
          method: 'POST',
          headers: H({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            code: voucherCode,
            days_value: durationDays,
            max_uses: 1,
            used_count: 0,
            used_devices: [],
            device_id: targetDevId
          })
        });
        if (!vIns.ok) {
          return res.status(500).json({ error: 'Gagal menyimpan voucher ke database.' });
        }

        return res.status(200).json({ success: true, code: voucherCode, message: 'Voucher berhasil dibuat' });
      } catch {
        return res.status(500).json({ error: 'Gagal membuat kode voucher.' });
      }
    }

    // 3. CLAIM VOUCHER
    if (body.action === 'claim_voucher' || body.action === 'redeem_voucher') {
      const voucherCode = body.code || body.voucher_code;
      const devIdTarget = normalizeDeviceId(body.device_id);
      const cleanVoucher = String(voucherCode || '').trim().toUpperCase();

      if (!cleanVoucher || !devIdTarget) {
        return res.status(400).json({ error: 'Kode voucher dan Device ID wajib diisi.' });
      }

      try {
        const vRes = await fetch(`${SUPABASE_URL}/rest/v1/vouchers?code=eq.${encodeURIComponent(cleanVoucher)}&select=*`, {
          headers: H(),
          cache: 'no-store'
        });
        if (!vRes.ok) {
          return res.status(500).json({ error: 'Gagal memeriksa kode voucher.' });
        }
        const vData = await vRes.json();

        if (!Array.isArray(vData) || vData.length === 0) {
          return res.status(400).json({ error: 'Kode voucher tidak valid.' });
        }

        const voucher = vData[0];
        const usedDevices = Array.isArray(voucher.used_devices) ? voucher.used_devices : [];

        if (deviceMatchesList(usedDevices, devIdTarget)) {
          return res.status(400).json({ error: 'Device ID Anda sudah pernah menggunakan voucher ini.' });
        }

        if (voucher.max_uses && Number(voucher.used_count || 0) >= Number(voucher.max_uses)) {
          return res.status(400).json({ error: 'Voucher sudah habis digunakan.' });
        }

        usedDevices.push(devIdTarget);
        const vPatch = await fetch(`${SUPABASE_URL}/rest/v1/vouchers?id=eq.${voucher.id}`, {
          method: 'PATCH',
          headers: H({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ used_count: (voucher.used_count || 0) + 1, used_devices: usedDevices })
        });
        if (!vPatch.ok) {
          return res.status(500).json({ error: 'Gagal memperbarui status penggunaan voucher.' });
        }

        const savedInfo = await catatTransaksiDanLisensi(
          SUPABASE_URL,
          SUPABASE_KEY,
          devIdTarget,
          voucher.days_value,
          0,
          'Voucher Claim',
          '',
          candidateUserId
        );
        if (!savedInfo) {
          return res.status(500).json({ error: 'Voucher tercatat namun gagal memperbarui lisensi.' });
        }

        return res.status(200).json({
          success: true,
          message: 'Voucher berhasil diklaim!',
          exp_date: savedInfo.exp_date,
          user_id: savedInfo.user_id || null
        });
      } catch {
        return res.status(500).json({ error: 'Gagal memproses klaim voucher.' });
      }
    }

    // 4. SAVE LICENSE (ADMIN MANUAL)
    if (body.action === 'save_license') {
      if (!requireAdmin(req, res, 'save_license')) return;
      const devIdTarget = normalizeDeviceId(body.device_id);
      if (!devIdTarget) return res.status(400).json({ success: false, error: 'Device ID wajib diisi.' });

      const sppgTarget = body.sppg_name || sppg_name || '';
      const existingLic = await findLicenseByDevice(SUPABASE_URL, SUPABASE_KEY, devIdTarget);

      const patchPayload = {
        exp_date: body.exp_date,
        status: body.status,
        updated_at: nowWIBTimestamp()
      };
      if (body.license_key) patchPayload.license_key = body.license_key;
      if (sppgTarget) patchPayload.sppg_name = sppgTarget;
      if (body.user_id !== undefined) patchPayload.user_id = body.user_id || null;

      let saveRes;
      if (existingLic) {
        saveRes = await fetch(
          `${SUPABASE_URL}/rest/v1/licenses?device_id=eq.${encodeURIComponent(existingLic.device_id)}`,
          {
            method: 'PATCH',
            headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
            body: JSON.stringify(patchPayload)
          }
        );
      } else {
        saveRes = await fetch(`${SUPABASE_URL}/rest/v1/licenses`, {
          method: 'POST',
          headers: H({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
          body: JSON.stringify({
            device_id: devIdTarget,
            client_name: body.client_name || 'Admin Manual',
            ...patchPayload
          })
        });
      }

      if (!saveRes.ok) {
        return res.status(500).json({ success: false, error: 'Gagal menyimpan lisensi di database.' });
      }

      return res.status(200).json({ success: true, message: 'Lisensi berhasil disimpan.' });
    }

    // DELETE LICENSE (ADMIN)
    if (body.action === 'delete_license') {
      if (!requireAdmin(req, res, 'delete_license')) return;
      if (!body.device_id) return res.status(400).json({ success: false, error: 'Device ID wajib diisi.' });
      const existingLic = await findLicenseByDevice(SUPABASE_URL, SUPABASE_KEY, body.device_id);
      const targetDev = encodeURIComponent(existingLic?.device_id || normalizeDeviceId(body.device_id));

      const dRes = await fetch(`${SUPABASE_URL}/rest/v1/licenses?device_id=eq.${targetDev}`, {
        method: 'DELETE',
        headers: H({ Prefer: 'return=minimal' })
      });
      if (!dRes.ok) return res.status(500).json({ success: false, error: 'Gagal menghapus lisensi.' });
      fetch(`${SUPABASE_URL}/rest/v1/backups?device_id=eq.${targetDev}`, {
        method: 'DELETE',
        headers: H({ Prefer: 'return=minimal' })
      }).catch(() => {});
      return res.status(200).json({ success: true, message: 'Lisensi dihapus.' });
    }

    // 5. SAVE PACKAGES (ADMIN — sesuai kolom: nama, hari, harga, discount_type, discount_value, discount_until, final_price)
    if (body.action === 'save_packages') {
      if (!requireAdmin(req, res, 'save_packages')) return;
      const pkgs = body.packages;
      if (!Array.isArray(pkgs) || pkgs.length === 0) {
        return res.status(400).json({ error: 'Data paket tidak valid.' });
      }

      try {
        const delRes = await fetch(`${SUPABASE_URL}/rest/v1/packages?id=not.is.null`, {
          method: 'DELETE',
          headers: H({ Prefer: 'return=minimal' })
        });
        if (!delRes.ok) {
          return res.status(500).json({ error: 'Gagal membersihkan daftar paket lama.' });
        }

        const rowsToInsert = pkgs.map(p => {
          const item = {
            nama: p.nama || p.name,
            hari: Number(p.hari || p.days),
            harga: Number(p.harga || p.price),
            discount_type: p.discount_type || 'none',
            discount_value: Number(p.discount_value || 0),
            discount_until: p.discount_until || null
          };
          item.final_price = hitungHargaFinalPaket(item);
          return item;
        });

        const insRes = await fetch(`${SUPABASE_URL}/rest/v1/packages`, {
          method: 'POST',
          headers: H({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(rowsToInsert)
        });
        if (!insRes.ok) {
          return res.status(500).json({ error: 'Gagal menyimpan daftar paket baru ke database.' });
        }

        return res.status(200).json({ success: true, message: 'Paket berhasil disimpan.' });
      } catch {
        return res.status(500).json({ error: 'Gagal menyimpan paket ke database.' });
      }
    }

    // 6. TOKOPAY / PAYMENT GATEWAY ORDER & WEBHOOK
    const merchantId = process.env.TOKOPAY_MERCHANT_ID;
    const secretKey = process.env.TOKOPAY_SECRET_KEY;
    const isWebhookTokopay = Boolean(!body.action && (body.tr_id || (body.status && body.reff_id && !body.paket_hari)));

    if (isWebhookTokopay) {
      const refIdCallback = body.reff_id || body.ref_id || body.custom_int;

      if (refIdCallback && merchantId && secretKey) {
        try {
          const st = await fetchTokopayStatus(merchantId, secretKey, refIdCallback);
          if (st.paid) {
            const { deviceId: targetDevId, paketHari: targetPaketHari } = parseReffId(refIdCallback);
            if (targetDevId) {
              await catatTransaksiDanLisensi(
                SUPABASE_URL,
                SUPABASE_KEY,
                targetDevId,
                targetPaketHari,
                st.nominal,
                'User QRIS / Voucher',
                '',
                null,
                refIdCallback
              );
              return res.status(200).json({ status: true, message: 'Webhook processed successfully' });
            }
          }
        } catch (e) {
          console.error('[Webhook verify error]:', e);
        }
      }
      return res.status(200).json({ status: true, message: 'Callback received' });
    }

    if (!merchantId || !secretKey) return res.status(500).json({ error: 'Kunci API Tokopay belum diatur.' });

    const cleanDevId = stripDeviceId(body.device_id || device_id || 'UNKNOWN');
    const paketHariFix = Number(body.paket_hari || paket_hari || 7);

    let nominal = Number(body.nominal || 0);
    if (!nominal || nominal <= 0) {
      try {
        const pkgRes = await fetch(`${SUPABASE_URL}/rest/v1/packages?hari=eq.${paketHariFix}&select=*`, {
          headers: H(),
          cache: 'no-store'
        });
        const pkgData = pkgRes.ok ? await pkgRes.json() : [];
        if (Array.isArray(pkgData) && pkgData.length > 0) {
          nominal = hitungHargaFinalPaket(pkgData[0]);
        }
      } catch {}
    }

    if (!nominal || nominal <= 0) {
      nominal = paketHariFix === 30 ? 50000 : 25000;
    }

    const refIdOrder = reff_id || `SIPGN__${cleanDevId}__${paketHariFix}__${Date.now()}`;
    const signature = crypto.createHash('md5').update(`${merchantId}${secretKey}${refIdOrder}`).digest('hex');
    const metodeChannel = body.metode || body.kode_channel || 'QRISREALTIME';

    try {
      const tokopayRes = await fetch(
        `https://api.tokopay.id/v1/order?merchant=${merchantId}&secret=${secretKey}&reff_id=${encodeURIComponent(refIdOrder)}&ref_id=${encodeURIComponent(refIdOrder)}&nominal=${nominal}&metode=${encodeURIComponent(metodeChannel)}&kode_channel=${encodeURIComponent(metodeChannel)}&signature=${signature}`,
        { cache: 'no-store' }
      );
      const tokopayData = await tokopayRes.json();

      const innerData = tokopayData?.data?.data || tokopayData?.data || tokopayData;
      const qr_link = innerData?.qr_link || innerData?.qr_url || innerData?.pay_url || null;
      const qr_string = innerData?.qr_string || innerData?.qr_code || innerData?.qr_content || null;
      const total_bayar = innerData?.total_bayar || innerData?.nominal || innerData?.total || nominal;

      return res.status(200).json({
        success: true,
        reff_id: refIdOrder,
        ref_id: refIdOrder,
        qr_link,
        qr_string,
        total_bayar,
        raw: tokopayData
      });
    } catch {
      return res.status(500).json({ error: 'Gagal membuat order ke Tokopay.' });
    }
  }

  // ==========================================
  // POLLING STATUS PEMBAYARAN TOKOPAY
  // ==========================================
  if (reff_id) {
    const merchantId = process.env.TOKOPAY_MERCHANT_ID;
    const secretKey = process.env.TOKOPAY_SECRET_KEY;
    if (!merchantId || !secretKey) return res.status(200).json({ is_paid: false, error: 'Kunci Tokopay belum diatur.' });

    try {
      const st = await fetchTokopayStatus(merchantId, secretKey, reff_id);

      if (st.paid) {
        let { deviceId: targetDevId, paketHari: targetPaketHari } = parseReffId(reff_id);
        if (!targetDevId && device_id) targetDevId = normalizeDeviceId(device_id);
        if (!paket_hari && targetPaketHari) paket_hari = targetPaketHari;

        if (!targetDevId) return res.status(200).json({ is_paid: false, error: 'Device ID tidak terdeteksi.' });

        const savedInfo = await catatTransaksiDanLisensi(
          SUPABASE_URL,
          SUPABASE_KEY,
          targetDevId,
          targetPaketHari,
          st.nominal,
          'User QRIS / Voucher',
          '',
          candidateUserId,
          reff_id
        );

        return res.status(200).json({
          api_rev: API_REV,
          is_paid: true,
          status: 'Success',
          exp_date: savedInfo?.exp_date || null,
          user_id: savedInfo?.user_id || null
        });
      }

      return res.status(200).json({ api_rev: API_REV, is_paid: false, raw_status: st.inner?.status || 'Unpaid' });
    } catch {
      return res.status(200).json({ api_rev: API_REV, is_paid: false, error: 'Gagal mengecek status Tokopay.' });
    }
  }

  return res.status(400).json({ api_rev: API_REV, error: 'Permintaan tidak valid.' });
}
