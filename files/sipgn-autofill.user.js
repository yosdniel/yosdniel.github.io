// ==UserScript==
// @name         SIPGN Autofill POP - Mindspace Studio
// @namespace    sipgn-autofill
// @version      3.10.0
// @description  Ultra-Modern Cyber-Bento Glassmorphic Suite untuk Otomatisasi SIPGN POP (AI Smart Algorithm, WhatsApp Schedule Parser, AI Support Chat, Encrypted Core Vault, Fake Camera, Command Palette Ctrl+K, Auto-Sequence & Auto-Isi Porsi Masal Step 2)
// @match        https://pop-sipgn.bgn.go.id/distribution*
// @match        https://pop-sipgn.bgn.go.id/*
// @run-at       document-start
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @connect      minduniverse.id
// @connect      www.minduniverse.id
// @connect      mindspace-id.vercel.app
// @updateURL    https://minduniverse.id/files/sipgn-autofill.user.js
// @downloadURL  https://minduniverse.id/files/sipgn-autofill.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ============================================================================
   * 0. CRYPTOGRAPHIC VAULT & INTEGRITY PROTECTION ENGINE (ANTI-TAMPER / ENCRYPTION)
   * ============================================================================ */
  const _0xVault = (() => {
    const _k = [0x4d, 0x49, 0x4e, 0x44, 0x53, 0x50, 0x41, 0x43, 0x45, 0x32, 0x30, 0x32, 0x36];
    const _enc = (str) => {
      try {
        const bytes = new TextEncoder().encode(String(str));
        const out = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) {
          out[i] = bytes[i] ^ _k[i % _k.length] ^ ((i * 7) & 0xff);
        }
        let bin = '';
        for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
        return 'MSV1:' + btoa(bin).split('').reverse().join('');
      } catch (e) {
        return String(str);
      }
    };
    const _dec = (cipher) => {
      try {
        if (!cipher || typeof cipher !== 'string' || !cipher.startsWith('MSV1:')) return cipher;
        const rev = cipher.slice(5).split('').reverse().join('');
        const bin = atob(rev);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          out[i] = bin.charCodeAt(i) ^ _k[i % _k.length] ^ ((i * 7) & 0xff);
        }
        return new TextDecoder().decode(out);
      } catch (e) {
        return '';
      }
    };
    const _sign = (payload) => {
      let h1 = 0x811c9dc5;
      const raw = `${payload}|${_k.join('.')}`;
      for (let i = 0; i < raw.length; i++) {
        h1 ^= raw.charCodeAt(i);
        h1 = Math.imul(h1, 0x01000193);
      }
      return (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0');
    };
    return Object.freeze({ enc: _enc, dec: _dec, sign: _sign });
  })();

  // Encrypted Endpoint & Salt Constants
  const _CFG_VAULT = Object.freeze({
    vApi: _0xVault.enc('https://www.minduniverse.id/api/tokopay'),
    aApi: _0xVault.enc('https://www.minduniverse.id/api/config'),
    aiApi: _0xVault.enc('https://mindspace-id.vercel.app/api/ai-support'),
    salt: _0xVault.enc('MINDSTUDIO2026')
  });

  const getVercelApiUrl = () => _0xVault.dec(_CFG_VAULT.vApi);
  const getAuthApiUrl = () => _0xVault.dec(_CFG_VAULT.aApi);
  const getAiApiUrl = () => _0xVault.dec(_CFG_VAULT.aiApi);
  const getSecretSalt = () => _0xVault.dec(_CFG_VAULT.salt);

  /* ============================================================================
   * 1. FAKE CAMERA ENGINE (GALERI KE KAMERA STREAM)
   * ============================================================================ */
  (function inisialisasiFakeCamera() {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      let img = null;
      let prevObjectUrl = null;

      setInterval(() => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (!img) return;
        const r = Math.max(canvas.width / img.width, canvas.height / img.height);
        const w = img.width * r, h = img.height * r;
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      }, 100);

      function pilihFile() {
        return new Promise((resolve, reject) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'image/*';
          input.onchange = () => {
            const f = input.files[0];
            if (!f) return reject(new DOMException('Batal', 'NotAllowedError'));
            const objectUrl = URL.createObjectURL(f);
            const i = new Image();
            i.onload = () => {
              if (prevObjectUrl) {
                try { URL.revokeObjectURL(prevObjectUrl); } catch (e) {}
              }
              prevObjectUrl = objectUrl;
              img = i;
              resolve();
            };
            i.onerror = () => {
              try { URL.revokeObjectURL(objectUrl); } catch (e) {}
              reject(new DOMException('Gambar gagal dimuat', 'NotReadableError'));
            };
            i.src = objectUrl;
          };
          input.oncancel = () => reject(new DOMException('Batal', 'NotAllowedError'));
          input.click();
        });
      }

      if (navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia = async () => {
          await pilihFile();
          return canvas.captureStream(15);
        };
        navigator.mediaDevices.enumerateDevices = async () => [
          { kind: 'videoinput', deviceId: 'fake', label: 'Kamera Galeri Mindspace', groupId: 'fake' }
        ];
      }
    } catch (e) {
      console.warn('[Autofill] Gagal menginisialisasi Fake Camera:', e);
    }
  })();

  /* ============================================================================
   * 2. KONFIGURASI & ENCRYPTED STORAGE KEYS
   * ============================================================================ */
  const CURRENT_VERSION = (typeof GM_info !== 'undefined' && GM_info.script)
    ? GM_info.script.version
    : '3.10.0';

  /* Pelaporan versi & sidik integritas ke server MindHUB (hanya hash badan skrip; tidak ada data pengguna). */
  let _msHash = '';
  const _msHashReady = (async () => {
    try {
      const src = (typeof GM_info !== 'undefined' && GM_info.scriptSource) || '';
      if (!src || !(window.crypto && crypto.subtle)) return;
      let t = String(src).replace(/\r\n?/g, '\n').replace(/\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\s*/, '');
      t = t.split('\n').map(l => l.replace(/\s+$/, '')).join('\n').trim();
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
      _msHash = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { /* abaikan */ }
  })();
  const msXhr = (opts) => {
    const go = () => {
      try {
        if (/^https:\/\/([^/]*\.)?(vercel\.app|minduniverse\.id)\//.test(String(opts.url || ''))) {
          opts.headers = Object.assign({}, opts.headers, { 'X-MS-Version': CURRENT_VERSION });
          if (_msHash) opts.headers['X-MS-Hash'] = _msHash;
        }
      } catch (e) { /* abaikan */ }
      return GM_xmlhttpRequest(opts);
    };
    if (_msHash) return go();
    Promise.race([_msHashReady, new Promise(r => setTimeout(r, 1500))]).then(go);
  };

  const LICENSE_STORAGE_KEY = 'sipgn_license_key';
  const DEVICE_STORAGE_KEY = 'sipgn_device_id';
  const SPPG_NAME_KEY = 'sipgn_sppg_name';
  const AUTH_TOKEN_KEY = 'sipgn_mindhub_jwt';
  const AUTH_USER_KEY = 'sipgn_mindhub_user';
  const DEVICE_LINKED_KEY = 'sipgn_device_linked_user';
  const STORAGE_KEY = 'sipgnAutofillData';
  const AUTO_KURIR_KEY = 'sipgn_auto_kurir_mbg';
  const MINIMIZE_KEY = 'sipgn_panel_minimized';
  const TYPING_SPEED_KEY = 'sipgn_typing_speed_level';
  const PANEL_POS_KEY = 'sipgn_panel_position_v3';

  // Keys Fitur Automasi & AI
  const JITTER_MODE_KEY = 'sipgn_jitter_mode_enabled';
  const REALTIME_CLOCK_KEY = 'sipgn_realtime_clock_enabled';
  const AUTO_ADVANCE_KEY = 'sipgn_auto_advance_enabled';
  const AUTO_SUBMIT_KEY = 'sipgn_auto_submit_enabled';
  const AUTO_CLOUD_SYNC_KEY = 'sipgn_auto_cloud_sync_enabled';
  const AI_AUTO_HEAL_KEY = 'sipgn_ai_auto_heal_enabled';
  const FLEET_MASTER_KEY = 'sipgn_fleet_master_v1';
  const AUTO_PORSI_STEP2_KEY = 'sipgn_auto_porsi_step2_enabled';

  let currentDatabaseExpDate = null;
  let cachedServerStatus = null;
  let intervalMonitorLisensi = null;
  let availableUpdateRelease = null;
  let mobilePanelOpen = false;
  let aiPromptTertunda = null;
  let activeTab = 'aksi'; // 'aksi' | 'daftar' | 'ai' | 'pengaturan'
  let searchQuery = '';
  let filterStatus = 'semua';
  let sortMode = 'default'; // 'default' | 'nama' | 'porsi' | 'ritase'
  let activityLogs = [];
  let isAutomating = false;
  let isScriptInitialized = false;
  let globalDragListenersAttached = false;
  let activeDragState = null;

  // State Fitur Tambahan & AI
  let inlineEditIdx = null;
  let autoCloudSyncTimer = null;
  let cloudSyncState = 'idle'; // 'idle' | 'syncing' | 'synced' | 'error'
  let activeSubmitCountdownCancel = null;
  let aiChatThinking = false;
  let aiChatHistory = [
    {
      role: 'assistant',
      text: 'Halo! Saya **Mindspace AI**. Saya siap membantu menyusun jadwal anti-konflik, mengekstrak teks jadwal WhatsApp menjadi data KPM, serta mendiagnosa kendala pengisian form SIPGN.'
    }
  ];

  // Guard anti-loop & anti-duplikasi
  let sedangInisialisasi = false;
  let modalUpdateSudahDitampilkan = false;
  let pemantauHalamanAktif = false;
  let porsiMasalUrlTerakhir = ''; // mencegah auto-isi porsi berulang pada URL yang sama

  function catatAktivitas(teks, tipe = 'info') {
    const waktu = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    activityLogs.unshift({ waktu, teks, tipe });
    if (activityLogs.length > 35) activityLogs.pop();
  }

  /* ============================================================================
   * 3. HELPER KEAMANAN, ENCRYPTED STORAGE, AUTH JWT & DEVICE LINKING
   * ============================================================================ */
  function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatRichTextSimple(text) {
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--ms-text-main);">$1</strong>')
      .replace(/`([^`]+)`/g, '<code style="background:var(--ms-soft); color:var(--ms-cyan); padding:1px 5px; border-radius:4px; font-family:var(--ms-font-mono); font-size:10.5px;">$1</code>')
      .replace(/\n/g, '<br>');
  }

  function normalisasiFormatJam(rawJam) {
    if (rawJam === null || rawJam === undefined) return '';
    const bersih = String(rawJam).trim().replace(/\./g, ':');
    const match = bersih.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/);
    if (!match) return '';
    const jam = parseInt(match[1], 10);
    const menit = parseInt(match[2], 10);
    if (isNaN(jam) || isNaN(menit) || jam < 0 || jam > 23 || menit < 0 || menit > 59) return '';
    return `${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}`;
  }

  function jamKeMenit(jamStr) {
    const norm = normalisasiFormatJam(jamStr);
    if (!norm) return null;
    const [h, m] = norm.split(':').map(Number);
    return h * 60 + m;
  }

  function menitKeJam(totalMenit) {
    const safeM = ((totalMenit % 1440) + 1440) % 1440;
    const h = Math.floor(safeM / 60);
    const m = safeM % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // Real-Time Clock & Jitter Mode (±1–4 Menit Alami)
  function terapkanRealTimeDanJitter(rawJam) {
    const useRealtime = dapatkanRealtimeClock();
    const useJitter = dapatkanJitterMode();

    let baseJam = normalisasiFormatJam(rawJam);
    if (useRealtime) {
      const now = new Date();
      baseJam = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    if (!baseJam) return '';

    if (useJitter) {
      const baseMenit = jamKeMenit(baseJam);
      if (baseMenit !== null) {
        const delta = (Math.floor(Math.random() * 4) + 1) * (Math.random() < 0.5 ? -1 : 1);
        const hasil = menitKeJam(baseMenit + delta);
        catatAktivitas(`Jitter Waktu: ${baseJam} → ${hasil} (${delta > 0 ? '+' : ''}${delta}m)`, 'info');
        return hasil;
      }
    }
    return baseJam;
  }

  // Pre-Flight Guard (Deteksi Konflik Jadwal & Porsi 0)
  function periksaKonflikPreFlight(data) {
    if (!data) return ['Data KPM tidak ditemukan.'];
    const konflik = [];
    const totalPorsi = hitungTotalPorsi(data);
    if (totalPorsi <= 0) {
      konflik.push('Total porsi bernilai 0 (belum ada porsi yang diisi).');
    }

    const mBerangkat = jamKeMenit(data.jamKeberangkatan);
    const mTiba = jamKeMenit(data.jamTibaTujuan);
    const mAmbil = jamKeMenit(data.jamJadwalPengambilan);
    const mKembali = jamKeMenit(data.jamOmprengKembaliSPPG);
    const mCuci = jamKeMenit(data.jamMulaiCuci);

    if (mBerangkat !== null && mTiba !== null && mTiba < mBerangkat) {
      konflik.push(`Jam Tiba (${normalisasiFormatJam(data.jamTibaTujuan)}) lebih awal dari Jam Berangkat (${normalisasiFormatJam(data.jamKeberangkatan)}).`);
    }
    if (mTiba !== null && mAmbil !== null && mAmbil < mTiba) {
      konflik.push(`Jadwal Ambil (${normalisasiFormatJam(data.jamJadwalPengambilan)}) lebih awal dari Jam Tiba (${normalisasiFormatJam(data.jamTibaTujuan)}).`);
    }
    if (mAmbil !== null && mKembali !== null && mKembali < mAmbil) {
      konflik.push(`Ompreng Kembali (${normalisasiFormatJam(data.jamOmprengKembaliSPPG)}) lebih awal dari Jadwal Ambil (${normalisasiFormatJam(data.jamJadwalPengambilan)}).`);
    }
    if (mKembali !== null && mCuci !== null && mCuci < mKembali) {
      konflik.push(`Jam Mulai Cuci (${normalisasiFormatJam(data.jamMulaiCuci)}) lebih awal dari Ompreng Kembali (${normalisasiFormatJam(data.jamOmprengKembaliSPPG)}).`);
    }
    return konflik;
  }

  function konfirmasiPreFlightJikaKonflik(data) {
    return new Promise((resolve) => {
      const daftarKonflik = periksaKonflikPreFlight(data);
      if (daftarKonflik.length === 0) return resolve(true);

      const overlay = buatOverlayModal('sipgn-preflight-modal');
      overlay.innerHTML = `
        <div class="ms-aurora-shell ms-modal-box" style="padding: 24px; border-radius: 22px; width: 400px; max-width: 92vw; text-align: left;">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
            <span style="font-size:26px;">🛡️</span>
            <div>
              <h3 style="margin:0; font-size:15.5px; font-weight:800; color:var(--ms-amber);">Pre-Flight Guard: Peringatan Data</h3>
              <div style="font-size:11px; color:var(--ms-text-muted);">Ditemukan anomali jadwal atau porsi pada <b>${escapeHtml(data.sekolah)}</b></div>
            </div>
          </div>
          <div class="ms-bento" style="padding:11px 13px; margin-bottom:14px; border-color:rgba(245,158,11,0.38); background:rgba(245,158,11,0.08);">
            <ul style="margin:0; padding-left:16px; font-size:11.5px; color:var(--ms-amber); display:flex; flex-direction:column; gap:5px;">
              ${daftarKonflik.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}
            </ul>
          </div>
          <button id="ms-preflight-ai-fix" class="ms-btn ms-btn-aurora" style="width:100%; padding:10px; margin-bottom:8px;">✨ Perbaiki Otomatis dengan AI Smart Schedule</button>
          <div style="display:flex; gap:8px;">
            <button id="ms-preflight-cancel" class="ms-btn ms-btn-ghost" style="flex:1; padding:10px;">Perbaiki Manual</button>
            <button id="ms-preflight-proceed" class="ms-btn ms-btn-primary" style="flex:1; padding:10px;">Tetap Jalankan</button>
          </div>
        </div>
      `;
      bantuAppendKeBody(overlay);
      document.getElementById('ms-preflight-ai-fix').onclick = () => {
        Object.assign(data, aiGenerateJadwalCerdas(data));
        simpanData(dataPenugasan);
        catatAktivitas(`AI Smart Schedule memperbaiki jadwal ${data.sekolah}`, 'success');
        tampilkanToast(`Jadwal "${escapeHtml(data.sekolah)}" dioptimasi AI!`, 'success');
        overlay.remove();
        renderPanel();
        resolve(true);
      };
      document.getElementById('ms-preflight-cancel').onclick = () => { overlay.remove(); resolve(false); };
      document.getElementById('ms-preflight-proceed').onclick = () => { overlay.remove(); resolve(true); };
    });
  }

  function bandingkanVersiSemver(vServer, vLokal) {
    const a = String(vServer || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const b = String(vLokal || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const numA = a[i] || 0;
      const numB = b[i] || 0;
      if (numA > numB) return 1;
      if (numA < numB) return -1;
    }
    return 0;
  }

  function validasiUrlUpdateAman(rawUrl) {
    try {
      const parsed = new URL(String(rawUrl || ''));
      if (parsed.protocol !== 'https:') return null;
      const allowedHosts = ['minduniverse.id', 'www.minduniverse.id'];
      if (!allowedHosts.includes(parsed.hostname)) return null;
      return parsed.href;
    } catch {
      return null;
    }
  }

  function cekUpdateAplikasiInApp() {
    return new Promise((resolve) => {
      const token = dapatkanAuthToken();
      const headers = { 'Cache-Control': 'no-cache, no-store' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      msXhr({
        method: 'GET',
        url: `${getVercelApiUrl()}?action=get_release&dev=${encodeURIComponent(String(secureGetGM(DEVICE_STORAGE_KEY, '') || ''))}&_t=${Date.now()}`,
        headers,
        onload: (res) => {
          try {
            const data = JSON.parse(res.responseText);
            const rel = data?.release || (data?.version ? data : null);
            if (rel && rel.version && bandingkanVersiSemver(rel.version, CURRENT_VERSION) > 0) {
              const safeUrl = validasiUrlUpdateAman(rel.download_url) || 'https://minduniverse.id/files/sipgn-autofill.user.js';
              availableUpdateRelease = {
                version: String(rel.version).trim(),
                download_url: safeUrl,
                changelog: String(rel.changelog || 'Pembaruan stabilitas dan peningkatan performa otomatis.').trim()
              };
              catatAktivitas(`Pembaruan tersedia: v${availableUpdateRelease.version}`, 'info');

              if (!modalUpdateSudahDitampilkan) {
                modalUpdateSudahDitampilkan = true;
                tampilkanToast(`Pembaruan v${escapeHtml(availableUpdateRelease.version)} tersedia!`, 'info', 4500);
                setTimeout(() => {
                  tampilkanModalDetailUpdate();
                }, 400);
              }

              if (document.getElementById('sipgn-autofill-panel')) renderPanel();
              resolve(availableUpdateRelease);
              return;
            }
            availableUpdateRelease = null;
            if (document.getElementById('sipgn-autofill-panel')) renderPanel();
            resolve(null);
          } catch (e) {
            resolve(null);
          }
        },
        onerror: () => resolve(null)
      });
    });
  }

  function tampilkanModalDetailUpdate() {
    const updateInfo = availableUpdateRelease || {
      version: '2.0.2',
      download_url: 'https://minduniverse.id/files/sipgn-autofill.user.js',
      changelog: '✨ Integrasi Mindspace AI Engine - Parser Jadwal WhatsApp Otomatis - AI Smart Schedule Optimizer - Tab AI Support Chat.'
    };

    const formatChangelogToHTML = (rawText) => {
      const text = String(rawText || '').trim();
      const items = text.split(/(?:^[-\u2022]|\n\s*[-\u2022])\s+/).map(item => item.trim()).filter(Boolean);

      if (items.length <= 1) {
        return `<div style="line-height: 1.6;">${escapeHtml(text)}</div>`;
      }

      return `<ul style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px;">
        ${items.map(item => `<li style="line-height: 1.5; color: var(--ms-text-sub);">${escapeHtml(item)}</li>`).join('')}
      </ul>`;
    };

    const overlay = buatOverlayModal('sipgn-update-modal');
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box" style="padding: 28px 32px; border-radius: 28px; width: 660px; max-width: 95vw; text-align: left; box-shadow: 0 35px 90px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.25);">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:20px; padding-bottom:12px; border-bottom:1px solid var(--ms-border);">
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="width:8px; height:8px; border-radius:50%; background:#10b981; box-shadow:0 0 10px #10b981;"></div>
            <span style="font-size:11px; font-weight:700; color:var(--ms-emerald); font-family:var(--ms-font-mono); text-transform:uppercase; letter-spacing:0.5px;">Sistem Pembaruan Otomatis</span>
          </div>
          <button id="ms-close-update-modal" class="ms-btn ms-btn-ghost" style="width:30px; height:30px; padding:0; border-radius:50%;">✕</button>
        </div>

        <div style="display:grid; grid-template-columns: 210px 1fr; gap: 20px; align-items: stretch; margin-bottom: 24px;">
          <div class="ms-bento" style="padding: 20px 16px; display:flex; flex-direction:column; align-items:center; text-align:center; background:var(--ms-soft);">
            <div style="margin-top: 14px; width: 72px; height: 72px; border-radius: 20px; background: color-mix(in srgb, var(--ms-cyan) 12%, transparent); border: 1px solid color-mix(in srgb, var(--ms-cyan) 30%, transparent); padding: 8px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px; box-shadow: 0 8px 24px color-mix(in srgb, var(--ms-cyan) 20%, transparent);">
              <img src="https://raw.githubusercontent.com/yosdniel/yosdniel.github.io/refs/heads/main/assets/favicon512.png" alt="Mindspace Logo" style="width: 100%; height: 100%; object-fit: contain; border-radius: 12px;" />
            </div>
            <div style="font-size: 14px; font-weight: 800; color:var(--ms-text-main); letter-spacing: -0.2px; margin-bottom: 2px;">SIPGN Autofill</div>
            <div style="font-size: 11.5px; font-weight: 700; color: var(--ms-cyan); font-family: var(--ms-font-mono); margin-bottom: 0px;">v.${escapeHtml(updateInfo.version)}</div>
            <div style="margin-top: 12px; font-size: 9.5px; color: var(--ms-text-muted); font-family: var(--ms-font-mono); line-height: 1.4;">
              Crafted by <strong style="color: var(--ms-text-muted); font-weight: 800; letter-spacing: 0.5px;">Mindspace Studio</strong>
            </div>
          </div>

          <div class="ms-bento" style="padding: 16px 18px; display: flex; flex-direction: column; background: var(--ms-soft);">
            <div style="display:flex; align-items:center; gap:6px; margin-bottom:10px;">
              <span style="font-size:14px;">📋</span>
              <span style="font-size:11px; font-weight:700; color:var(--ms-cyan); text-transform:uppercase; letter-spacing:0.3px;">Catatan Perubahan (Changelogs)</span>
            </div>
            <div class="ms-scroll" style="flex: 1; max-height: 160px; overflow-y: auto; font-size: 11.5px; padding-right: 4px;">
              ${formatChangelogToHTML(updateInfo.changelog)}
            </div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <button id="ms-later-update-btn" class="ms-btn ms-btn-ghost" style="padding: 12px; font-size: 12.5px; justify-content: center; border-radius: 14px;">Nanti Saja</button>
          <button id="ms-install-update-btn" class="ms-btn ms-btn-emerald" style="padding: 12px; font-size: 12.5px; justify-content: center; border-radius: 14px;">🚀 Update Sekarang</button>
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);

    document.getElementById('ms-close-update-modal').onclick = () => overlay.remove();
    document.getElementById('ms-later-update-btn').onclick = () => overlay.remove();
    document.getElementById('ms-install-update-btn').onclick = () => {
      catatAktivitas(`Memulai unduhan update v${updateInfo.version}`, 'success');
      window.open(updateInfo.download_url, '_blank', 'noopener,noreferrer');
      tampilkanToast('Tab instalasi Tampermonkey dibuka. Klik "Update / Reinstall" lalu muat ulang halaman.', 'info', 5500);
      overlay.remove();
    };
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
  }

  function secureSetGM(key, rawValue) {
    try {
      const cipher = _0xVault.enc(rawValue);
      GM_setValue(key, cipher);
    } catch (e) {}
  }

  function secureGetGM(key, fallback = '') {
    try {
      const stored = GM_getValue(key, '');
      if (!stored) return fallback;
      const dec = _0xVault.dec(stored);
      return dec || fallback;
    } catch (e) {
      return fallback;
    }
  }

  function dapatkanAuthToken() {
    return secureGetGM(AUTH_TOKEN_KEY, '');
  }

  function decodeJWTPayload(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
      return JSON.parse(atob(padded));
    } catch (e) {
      return null;
    }
  }

  function simpanAuthSession(token, userData = null) {
    try {
      secureSetGM(AUTH_TOKEN_KEY, String(token || ''));
      const jwtPayload = decodeJWTPayload(token) || {};
      const mergedUser = { ...jwtPayload, ...(userData && typeof userData === 'object' ? userData : {}) };
      if (!mergedUser.id && (jwtPayload.sub || jwtPayload.user_id || jwtPayload.userId)) {
        mergedUser.id = jwtPayload.sub || jwtPayload.user_id || jwtPayload.userId;
      }
      if (Object.keys(mergedUser).length > 0) {
        secureSetGM(AUTH_USER_KEY, JSON.stringify(mergedUser));
      }
    } catch (e) {}
  }

  function dapatkanAuthUser() {
    try {
      const raw = secureGetGM(AUTH_USER_KEY, '');
      const parsed = raw ? JSON.parse(raw) : {};
      const token = dapatkanAuthToken();
      const jwtPayload = decodeJWTPayload(token) || {};
      const userObj = { ...jwtPayload, ...parsed };
      if (!userObj.id) userObj.id = userObj.user_id || userObj.userId || userObj.sub || null;
      return Object.keys(userObj).length > 0 ? userObj : null;
    } catch (e) {
      return null;
    }
  }

  function dapatkanUserIdAktif() {
    const user = dapatkanAuthUser();
    return user ? (user.id || user.user_id || user.userId || user.sub || null) : null;
  }

  function simpanStatusTautanLokal(userId, status = true) {
    try {
      const key = `${DEVICE_LINKED_KEY}_${dapatkanDeviceID()}`;
      if (status && userId) secureSetGM(key, String(userId));
      else if (typeof GM_deleteValue === 'function') GM_deleteValue(key);
      else GM_setValue(key, '');
    } catch (e) {}
  }

  function cekStatusTautanLokal(userId) {
    if (!userId) return false;
    try {
      const savedUserId = secureGetGM(`${DEVICE_LINKED_KEY}_${dapatkanDeviceID()}`, '');
      return savedUserId && String(savedUserId) === String(userId);
    } catch (e) {
      return false;
    }
  }

  function hapusAuthSession() {
    try {
      if (typeof GM_deleteValue === 'function') {
        GM_deleteValue(AUTH_TOKEN_KEY);
        GM_deleteValue(AUTH_USER_KEY);
      } else {
        GM_setValue(AUTH_TOKEN_KEY, '');
        GM_setValue(AUTH_USER_KEY, '');
      }
    } catch (e) {}
  }

  function cekValiditasJWT(token) {
    const payload = decodeJWTPayload(token);
    if (!payload) return false;
    if (payload.exp && typeof payload.exp === 'number') {
      if (payload.exp <= Math.floor(Date.now() / 1000)) return false;
    }
    return true;
  }

  function loginMindHUB(username, password) {
    return new Promise((resolve, reject) => {
      const devId = dapatkanDeviceID();
      const sig = _0xVault.sign(`${username}|${devId}`);
      msXhr({
        method: 'POST',
        url: getAuthApiUrl(),
        headers: {
          'Content-Type': 'application/json',
          'X-MS-Integrity': sig
        },
        data: JSON.stringify({
          action: 'login',
          client: 'userscript',
          username: username,
          password: password,
          device_id: devId,
          signature: sig
        }),
        onload: function (res) {
          try {
            const data = JSON.parse(res.responseText);
            if (data && data.token && cekValiditasJWT(data.token)) {
              const userPayload = data.user || data.account || {
                id: data.user_id || data.id || null,
                username: username
              };
              simpanAuthSession(data.token, userPayload);
              if (userPayload && userPayload.sppg_name) simpanNamaSPPG(userPayload.sppg_name);
              resolve({ success: true, data: data });
            } else {
              resolve({
                success: false,
                error: (data && (data.error || data.message || data.msg)) || 'Username atau password salah.'
              });
            }
          } catch (e) {
            reject('Respon autentikasi dari server tidak valid.');
          }
        },
        onerror: () => reject('Gagal menghubungi server autentikasi MindHUB.')
      });
    });
  }

  function linkDeviceKeAkun() {
    return new Promise((resolve, reject) => {
      const token = dapatkanAuthToken();
      const devId = dapatkanDeviceID();
      const authUser = dapatkanAuthUser();
      const userId = dapatkanUserIdAktif();

      if (!token) return resolve({ success: false, error: 'Sesi login tidak ditemukan. Silakan login ulang.' });

      const sig = _0xVault.sign(`${devId}|${userId || ''}`);
      const payload = {
        action: 'link_device',
        device_id: devId,
        user_id: userId,
        account_id: userId,
        username: authUser?.username || '',
        sppg_name: dapatkanNamaSPPG() || authUser?.sppg_name || '',
        signature: sig
      };

      const kirimRequestLink = (targetUrl) => new Promise((resReq, rejReq) => {
        msXhr({
          method: 'POST',
          url: targetUrl,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-MS-Integrity': sig
          },
          data: JSON.stringify(payload),
          onload: (res) => {
            try { resReq({ status: res.status, data: JSON.parse(res.responseText) }); }
            catch (e) { resReq({ status: res.status, data: { success: false, error: 'Respon server tidak valid.' } }); }
          },
          onerror: () => rejReq('Gagal menghubungi server untuk menautkan perangkat.')
        });
      });

      (async () => {
        try {
          const [hasilVercel, hasilAuth] = await Promise.allSettled([
            kirimRequestLink(getVercelApiUrl()),
            kirimRequestLink(getAuthApiUrl())
          ]);
          const resVercel = hasilVercel.status === 'fulfilled' ? hasilVercel.value : null;
          const resAuth = hasilAuth.status === 'fulfilled' ? hasilAuth.value : null;
          const suksesVercel = Boolean(resVercel && resVercel.data && resVercel.data.success);
          const suksesAuth = Boolean(resAuth && resAuth.data && resAuth.data.success);

          if (suksesVercel || suksesAuth) {
            const dataUtama = suksesVercel ? resVercel.data : resAuth.data;
            const resolvedUserId = dataUtama.user_id || dataUtama.account_id || userId;
            if (resolvedUserId) simpanStatusTautanLokal(resolvedUserId, true);
            if (cachedServerStatus) {
              cachedServerStatus.is_linked = true;
              cachedServerStatus.linked = true;
              cachedServerStatus.user_id = resolvedUserId;
            }
            resolve({ ...dataUtama, success: true, user_id: resolvedUserId });
            return;
          }
          if (hasilVercel.status === 'rejected' && hasilAuth.status === 'rejected') {
            reject(hasilVercel.reason || 'Gagal menghubungi server.');
            return;
          }
          resolve((resVercel && resVercel.data) || (resAuth && resAuth.data) || { success: false, error: 'Gagal menautkan perangkat.' });
        } catch (err) {
          reject(err);
        }
      })();
    });
  }

  /* ============================================================================
   * 4. ULTRA-PREMIUM CYBER-AURORA BENTO DESIGN SYSTEM (v2.0.2)
   * ============================================================================ */
  function pasangDesignSystemCSS() {
    if (!document.getElementById('ms-font-jakarta')) {
      const link = document.createElement('link');
      link.id = 'ms-font-jakarta';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
      (document.head || document.documentElement).appendChild(link);
    }

    terapkanTema();
    if (document.getElementById('ms-design-system-style')) return;
    const style = document.createElement('style');
    style.id = 'ms-design-system-style';
    style.textContent = `
      :root {
        --ms-cyan:#7c5cff; --ms-accent2:#ff6ec7; --ms-aqua:#2dd4ff; --ms-indigo:#7c5cff; --ms-violet:#8a52ee;
        --ms-grad:linear-gradient(135deg,var(--ms-accent2),var(--ms-cyan) 58%,var(--ms-aqua));
        --ms-hero:linear-gradient(135deg,#ff6ec7,#7c5cff 55%,#2dd4ff);
        --ms-mesh1:rgba(255,110,199,.30); --ms-mesh2:rgba(45,212,255,.28); --ms-mesh3:rgba(167,139,250,.30);
        --ms-emerald:#0b8f6b; --ms-amber:#a86200; --ms-rose:#c93560; --ms-blue:#3563d6; --ms-teal:#0b827c;
        --ms-text-main:#12142a; --ms-text-sub:#3d4159; --ms-text-muted:#737891;
        --ms-surface:#f5f3ff; --ms-card:#ffffff; --ms-soft:#ece9fb; --ms-border:rgba(30,34,80,0.09);
        --ms-bg-bento:#ffffff;
        --ms-shadow:0 1px 2px rgba(32,35,80,.04),0 8px 22px rgba(32,35,80,.07);
        --ms-font-sans:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        --ms-font-mono:'JetBrains Mono',monospace;
      }
      :root[data-ms-theme="dark"] {
        --ms-cyan:#a58bff; --ms-accent2:#ff7ac9; --ms-aqua:#38d6ff;
        --ms-hero:linear-gradient(135deg,#b4308a,#4a35c9 55%,#0e8fb0);
        --ms-mesh1:rgba(255,110,199,.16); --ms-mesh2:rgba(45,212,255,.13); --ms-mesh3:rgba(124,92,255,.22);
        --ms-cyan:#a58bff; --ms-emerald:#3ed3a4; --ms-amber:#f2b44c; --ms-rose:#ff7a9c; --ms-blue:#7ea4ff; --ms-teal:#45d6cc;
        --ms-text-main:#f2f3fb; --ms-text-sub:#c8cbe0; --ms-text-muted:#9095b0;
        --ms-surface:#0e0c1f; --ms-card:#1a1736; --ms-soft:#262148; --ms-border:rgba(255,255,255,0.09);
        --ms-bg-bento:#1a1736; --ms-shadow:0 8px 22px rgba(0,0,0,.35);
      }
      :root[data-ms-accent="hijau"] { --ms-cyan:#0b8f6b; --ms-accent2:#13a89e; --ms-aqua:#5eead4; --ms-hero:linear-gradient(135deg,#34d399,#0b8f6b 55%,#06b6d4); --ms-mesh1:rgba(52,211,153,.28); --ms-mesh3:rgba(94,234,212,.26); }
      :root[data-ms-accent="merah"] { --ms-cyan:#d6406c; --ms-accent2:#a846c9; --ms-aqua:#fb923c; --ms-hero:linear-gradient(135deg,#fb7185,#d6406c 55%,#a846c9); --ms-mesh1:rgba(251,113,133,.30); --ms-mesh2:rgba(251,146,60,.22); }
      :root[data-ms-accent="emas"]  { --ms-cyan:#b87400; --ms-accent2:#d9632b; --ms-aqua:#facc15; --ms-hero:linear-gradient(135deg,#fbbf24,#d9632b 55%,#b87400); --ms-mesh1:rgba(251,191,36,.30); --ms-mesh2:rgba(249,115,22,.22); }
      .ms-ui-root, .ms-ui-root * { box-sizing:border-box; font-family:var(--ms-font-sans); }
      .ms-ui-root { -webkit-user-select:none !important; user-select:none !important; color:var(--ms-text-main); }
      .ms-ui-root input, .ms-ui-root textarea, .ms-ui-root select { -webkit-user-select:text !important; user-select:text !important; }
      .ms-ui-root h3, .ms-ui-root h4 { color:var(--ms-text-main); }
      @keyframes msSlideIn { from { opacity:0; transform:translateY(12px) scale(.98); } to { opacity:1; transform:none; } }
      @keyframes msShimmerSweep { from { transform:translateX(-140%); } to { transform:translateX(260%); } }
      @keyframes msPulseRing { 0% { transform:scale(.95); opacity:.9; } 70%,100% { transform:scale(2.1); opacity:0; } }
      .ms-aurora-shell {
        background:radial-gradient(120% 340px at 50% 0, color-mix(in srgb,var(--ms-cyan) 13%,transparent), transparent 75%), var(--ms-surface);
        border:1px solid var(--ms-border); color:var(--ms-text-main);
        box-shadow:0 30px 70px -12px rgba(30,34,80,.38);
        }
      .ms-scroll::-webkit-scrollbar { width:5px; height:5px; }
      .ms-scroll::-webkit-scrollbar-thumb { background:var(--ms-border); border-radius:99px; }
      .ms-bento { background:var(--ms-card); border:1px solid var(--ms-border); border-radius:20px; box-shadow:var(--ms-shadow); }
      .ms-drag-grip { cursor:grab; touch-action:none; }
      .ms-drag-grip:active { cursor:grabbing; }
      .ms-btn { position:relative; overflow:hidden; border:1px solid transparent; border-radius:13px; font-weight:700; font-size:11.5px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; transition:transform .18s,filter .18s,box-shadow .18s; color:var(--ms-text-main); background:var(--ms-soft); line-height:1.3; margin:0; }
      .ms-btn:hover:not(:disabled) { transform:translateY(-1px); filter:brightness(1.04); }
      .ms-btn:active:not(:disabled) { transform:scale(.985); }
      .ms-btn:focus-visible, .ms-dock-btn:focus-visible { outline:2px solid var(--ms-cyan); outline-offset:2px; }
      .ms-btn:disabled { opacity:.42; cursor:not-allowed; }
      .ms-btn-aurora, .ms-btn-primary, .ms-btn-cyan { background:linear-gradient(135deg,var(--ms-cyan),var(--ms-accent2)); color:#fff; box-shadow:0 10px 22px -8px var(--ms-cyan); border-radius:16px; }
      .ms-btn-emerald { background:#0b8f6b; color:#fff; }
      .ms-btn-violet { background:#7b46e0; color:#fff; }
      .ms-btn-ghost { background:var(--ms-card); border-color:var(--ms-border); color:var(--ms-text-main); }
      .ms-btn-danger { background:color-mix(in srgb,var(--ms-rose) 12%,transparent); color:var(--ms-rose); }
      .ms-input, .ms-select, .ms-textarea { width:100%; padding:10px 13px; border-radius:13px; border:1px solid var(--ms-border); background:var(--ms-soft); color:var(--ms-text-main); font-size:12px; font-weight:500; outline:none; margin:0; height:auto; }
      .ms-input:focus, .ms-select:focus, .ms-textarea:focus { border-color:var(--ms-cyan); box-shadow:0 0 0 3px color-mix(in srgb,var(--ms-cyan) 20%,transparent); }
      .ms-select { appearance:none; background-image:linear-gradient(45deg,transparent 50%,var(--ms-text-muted) 50%),linear-gradient(135deg,var(--ms-text-muted) 50%,transparent 50%); background-position:calc(100% - 15px) 52%,calc(100% - 10px) 52%; background-size:5px 5px; background-repeat:no-repeat; padding-right:30px; cursor:pointer; }
      .ms-select option { background:var(--ms-card); color:var(--ms-text-main); }
      .ms-bottom-fix, #ms-bottom-bar { position:sticky; bottom:-16px; z-index:5; margin:12px -16px -16px; padding:8px 16px 16px; background:var(--ms-surface); border-top:1px solid var(--ms-border); box-shadow:0 -10px 24px -12px rgba(20,22,60,.28); }
      #ms-bottom-bar .ms-btn-ghost { background:var(--ms-card); }
      #ms-bottom-bar .ms-dock-bar { position:static; margin-top:6px; }
      .ms-dock-bar { display:grid; grid-template-columns:repeat(4,1fr); gap:4px; padding:6px; background:var(--ms-card); border:1px solid var(--ms-border); border-radius:22px; box-shadow:0 10px 28px rgba(32,35,80,.14); position:sticky; bottom:0; z-index:5; margin-top:12px; }
      .ms-dock-btn { padding:7px 4px; border-radius:16px; border:0; background:transparent; color:var(--ms-text-muted); font-size:10px; font-weight:700; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:3px; }
      .ms-dock-btn.active { background:var(--ms-text-main); color:var(--ms-card); }
      .ms-range { -webkit-appearance:none; width:100%; height:6px; border-radius:99px; background:var(--ms-soft); outline:none; }
      .ms-range::-webkit-slider-thumb { -webkit-appearance:none; width:18px; height:18px; border-radius:50%; background:var(--ms-cyan); border:3px solid #fff; box-shadow:0 2px 8px rgba(0,0,0,.25); cursor:pointer; }
      .ms-kbd { font-family:var(--ms-font-mono); font-size:9.5px; padding:2px 6px; border-radius:6px; background:var(--ms-soft); color:var(--ms-text-sub); }
      .ms-sw { width:30px; height:17px; border-radius:10px; background:color-mix(in srgb,var(--ms-text-muted) 32%,transparent); position:relative; flex-shrink:0; font-size:0 !important; }
      .ms-sw::after { content:''; position:absolute; width:13px; height:13px; border-radius:50%; background:#fff; top:2px; left:2px; transition:left .18s; }
      .ms-sw[data-on="1"] { background:var(--ms-cyan); }
      .ms-sw[data-on="1"]::after { left:15px; }
      .ms-seg { display:flex; gap:3px; padding:4px; background:var(--ms-soft); border-radius:14px; }
      .ms-seg button { flex:1; border:0; background:transparent; border-radius:11px; padding:7px 4px; font-size:10.5px; font-weight:700; color:var(--ms-text-muted); cursor:pointer; }
      .ms-seg button.on { background:var(--ms-card); color:var(--ms-text-main); box-shadow:0 2px 8px rgba(32,35,80,.12); }
      .ms-ai-bubble-user, .ms-ai-bubble-bot { max-width:90%; padding:9px 12px; font-size:11.5px; line-height:1.5; }
      .ms-ai-bubble-user { align-self:flex-end; border-radius:16px 16px 5px 16px; background:linear-gradient(135deg,var(--ms-cyan),var(--ms-accent2)); color:#fff; }
      .ms-ai-bubble-bot { align-self:flex-start; border-radius:16px 16px 16px 5px; background:var(--ms-soft); color:var(--ms-text-sub); }
      #ms-toast-container { position:fixed; bottom:20px; left:20px; z-index:2147483647; display:flex; flex-direction:column; gap:8px; pointer-events:none; }
      .ms-toast { pointer-events:auto; min-width:265px; max-width:350px; padding:12px 15px; border-radius:16px; background:var(--ms-card); border:1px solid var(--ms-border); border-left-width:4px; color:var(--ms-text-main); font-size:12px; font-weight:600; box-shadow:0 18px 40px rgba(20,22,60,.25); display:flex; align-items:center; gap:10px; animation:msSlideIn .24s ease; }
      /* --- v3.0.0 Aurora Mesh (konsep J) --- */
      html .ms-aurora-shell {
        background:
          radial-gradient(60% 230px at 94% 0, var(--ms-mesh1), transparent 70%),
          radial-gradient(60% 250px at 0 16%, var(--ms-mesh2), transparent 70%),
          radial-gradient(75% 280px at 50% 100%, var(--ms-mesh3), transparent 70%),
          var(--ms-surface);
      }
      html .ms-bento { background:color-mix(in srgb,var(--ms-card) 66%,transparent); -webkit-backdrop-filter:blur(14px) saturate(1.35); backdrop-filter:blur(14px) saturate(1.35); border:1px solid color-mix(in srgb,#fff 72%,transparent); box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 14px 30px -18px rgba(60,40,140,.35); }
      :root[data-ms-theme="dark"] .ms-bento { border-color:rgba(255,255,255,.09); box-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 14px 30px -18px rgba(0,0,0,.6); }
      html .ms-btn-aurora, html .ms-btn-primary, html .ms-btn-cyan { background:var(--ms-grad); background-size:140% 140%; box-shadow:0 14px 28px -10px var(--ms-accent2); }
      html .ms-ai-bubble-user { background:var(--ms-grad); }
      html .ms-dock-btn.active { background:var(--ms-grad); color:#fff; box-shadow:0 10px 20px -10px var(--ms-cyan); }
      html .ms-sw[data-on="1"] { background:var(--ms-grad); }
      html .ms-seg button.on { background:var(--ms-card); color:var(--ms-cyan); }
      html .ms-input:focus, html .ms-select:focus, html .ms-textarea:focus { border-color:var(--ms-cyan); box-shadow:0 0 0 3px color-mix(in srgb,var(--ms-accent2) 22%,transparent); }
      html .ms-dock-bar { background:var(--ms-card); }
      @media (prefers-reduced-motion: reduce) { html .ms-aurora-shell *, html .ms-btn-primary { animation:none !important; } }
      /* --- animasi v2.2.0 --- */
      @keyframes msRise { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:none; } }
      @keyframes msPop { from { opacity:0; transform:translateY(18px) scale(.94); } to { opacity:1; transform:none; } }
      @keyframes msSheet { from { transform:translateY(100%); } to { transform:none; } }
      @keyframes msFade { from { opacity:0; } to { opacity:1; } }
      @keyframes msGrow { from { width:0; } }
      @keyframes msRipple { to { transform:scale(1); opacity:0; } }
      @keyframes msKnobOn { 0% { left:2px; } 70% { left:17px; } 100% { left:15px; } }
      @keyframes msKnobOff { 0% { left:15px; } 70% { left:0; } 100% { left:2px; } }
      @keyframes msHalo { 0% { box-shadow:0 0 0 0 color-mix(in srgb,var(--ms-cyan) 55%,transparent); } 70%,100% { box-shadow:0 0 0 18px transparent; } }
      @keyframes msBreath { 50% { background-position:100% 50%; } }
      .ms-open { animation:msPop .42s cubic-bezier(.2,.9,.3,1.15) backwards; }
      .ms-open-sheet { animation:msSheet .38s cubic-bezier(.2,.85,.25,1) backwards; }
      .ms-stagger > * { animation:msRise .42s cubic-bezier(.16,1,.3,1) backwards; }
      .ms-stagger > *:nth-child(2) { animation-delay:.06s; }
      .ms-stagger > *:nth-child(3) { animation-delay:.12s; }
      .ms-stagger > *:nth-child(4) { animation-delay:.18s; }
      .ms-stagger > *:nth-child(n+5) { animation-delay:.24s; }
      .ms-bar-fill { animation:msGrow .9s .15s cubic-bezier(.16,1,.3,1) backwards; }
      .ms-modal-backdrop:not(.ms-noanim) { animation:msFade .22s ease; }
      .ms-modal-backdrop:not(.ms-noanim) .ms-modal-box { animation:msPop .36s cubic-bezier(.2,.9,.3,1.12) backwards; }
      .ms-dock-btn { transition:background .2s,color .2s,transform .15s; }
      .ms-dock-btn:active, .ms-seg button:active { transform:scale(.93); }
      .ms-dock-btn.active svg { animation:msPop .4s cubic-bezier(.2,.9,.3,1.4); }
      .ms-btn-aurora { background-size:180% 180%; animation:msBreath 6s ease-in-out infinite; }
      .ms-btn-aurora:not(:disabled)::after { content:''; position:absolute; top:0; left:0; width:40%; height:100%; background:linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent); transform:translateX(-140%); animation:msShimmerSweep 3.6s ease-in-out infinite; pointer-events:none; }
      .ms-ripple { position:absolute; border-radius:50%; background:currentColor; opacity:.22; transform:scale(0); animation:msRipple .55s ease-out forwards; pointer-events:none; }
      .ms-sw.ms-flip[data-on="1"]::after { animation:msKnobOn .38s ease; }
      .ms-sw.ms-flip[data-on="0"]::after { animation:msKnobOff .38s ease; }
      #sipgn-fab-trigger { animation:msHalo 2.4s ease-out infinite; }
      #sipgn-fab-info { animation:msRise .4s ease backwards; }
      div.ms-bento { transition:border-color .2s,box-shadow .2s,translate .2s; }
      @media (hover:hover) { div.ms-bento:hover { translate:0 -1px; } }

      @media (prefers-reduced-motion:reduce) { .ms-ui-root, .ms-ui-root *, .ms-ui-root *::before, .ms-ui-root *::after { animation:none !important; transition:none !important; } .ms-ripple { display:none; } }
      @media (max-width:640px) {
        .ms-modal-backdrop { align-items:flex-end !important; }
        .ms-modal-box { width:100vw !important; max-width:100vw !important; max-height:90vh !important; overflow-y:auto; border-radius:28px 28px 0 0 !important; padding-bottom:calc(env(safe-area-inset-bottom,0px) + 20px) !important; }
        #ms-toast-container { left:12px; right:12px; bottom:auto; top:12px; }
        .ms-toast { max-width:100%; min-width:0; }
        .ms-btn { min-height:34px; }
        .ms-input, .ms-select, .ms-textarea { font-size:16px; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function tampilkanToast(pesan, tipe = 'info', durasi = 3200) {
    pasangDesignSystemCSS();
    let container = document.getElementById('ms-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'ms-toast-container';
      container.className = 'ms-ui-root';
      bantuAppendKeBody(container);
    }

    const ikonMap = { success: '✅', error: '❌', warning: '⚠️', info: '⚡' };
    const warnaMap = {
      success: 'rgba(16, 185, 129, 0.48)',
      error: 'rgba(244, 63, 94, 0.48)',
      warning: 'rgba(245, 158, 11, 0.48)',
      info: 'color-mix(in srgb, var(--ms-cyan) 48%, transparent)'
    };

    const toast = document.createElement('div');
    toast.className = 'ms-toast';
    toast.style.borderColor = warnaMap[tipe] || warnaMap.info;
    toast.innerHTML = `<span style="font-size:15px;">${ikonMap[tipe] || '⚡'}</span><span style="line-height:1.4;">${pesan}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, durasi);
  }

  function isMobileDevice() {
    return window.innerWidth <= 640 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  function dapatkanTopZIndex() {
    return 2147483647;
  }

  function bantuAppendKeBody(element) {
    if (!element) return;
    if (document.body) {
      document.body.appendChild(element);
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        if (document.body) document.body.appendChild(element);
      });
    }
  }

  /* ============================================================================
   * 5. STATE, PREFERENCE, MASTER ARMADA & DRAGGABLE POSITION HELPERS
   * ============================================================================ */
  function dapatkanBoolPref(gmKey, defaultVal = false) {
    try {
      const val = GM_getValue(gmKey, defaultVal);
      return val === true || val === 'true';
    } catch (e) {
      const val = localStorage.getItem(gmKey);
      return val === null ? defaultVal : val === 'true';
    }
  }

  function simpanBoolPref(gmKey, val) {
    try { GM_setValue(gmKey, Boolean(val)); } catch (e) {}
    localStorage.setItem(gmKey, String(Boolean(val)));
  }

  const dapatkanJitterMode = () => dapatkanBoolPref(JITTER_MODE_KEY, false);
  const simpanJitterMode = (val) => simpanBoolPref(JITTER_MODE_KEY, val);
  const dapatkanRealtimeClock = () => dapatkanBoolPref(REALTIME_CLOCK_KEY, false);
  const simpanRealtimeClock = (val) => simpanBoolPref(REALTIME_CLOCK_KEY, val);
  const dapatkanAutoAdvance = () => dapatkanBoolPref(AUTO_ADVANCE_KEY, false);
  const simpanAutoAdvance = (val) => simpanBoolPref(AUTO_ADVANCE_KEY, val);
  const dapatkanAutoSubmit = () => dapatkanBoolPref(AUTO_SUBMIT_KEY, false);
  const simpanAutoSubmit = (val) => simpanBoolPref(AUTO_SUBMIT_KEY, val);
  const dapatkanAutoCloudSync = () => dapatkanBoolPref(AUTO_CLOUD_SYNC_KEY, true);
  const simpanAutoCloudSync = (val) => simpanBoolPref(AUTO_CLOUD_SYNC_KEY, val);
  const dapatkanAiAutoHeal = () => dapatkanBoolPref(AI_AUTO_HEAL_KEY, true);
  const simpanAiAutoHeal = (val) => simpanBoolPref(AI_AUTO_HEAL_KEY, val);
  const dapatkanAutoPorsiStep2 = () => dapatkanBoolPref(AUTO_PORSI_STEP2_KEY, false);
  const simpanAutoPorsiStep2 = (val) => simpanBoolPref(AUTO_PORSI_STEP2_KEY, val);

  function muatMasterArmada() {
    try {
      const raw = GM_getValue(FLEET_MASTER_KEY, '') || localStorage.getItem(FLEET_MASTER_KEY);
      if (!raw) return [{ namaKurir: 'BUDIAWAN SUTARJO', platNomor: 'BK1234ABC' }];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function simpanMasterArmada(list) {
    const str = JSON.stringify(list);
    try { GM_setValue(FLEET_MASTER_KEY, str); } catch (e) {}
    localStorage.setItem(FLEET_MASTER_KEY, str);
  }

  function tambahPresetArmadaJikaBaru(namaKurir, platNomor) {
    const nama = String(namaKurir || '').trim();
    const plat = String(platNomor || '').trim().toUpperCase();
    if (!nama && !plat) return;
    const list = muatMasterArmada();
    const exists = list.some(
      (a) => String(a.namaKurir || '').toLowerCase() === nama.toLowerCase() && String(a.platNomor || '').toUpperCase() === plat
    );
    if (!exists) {
      list.push({ namaKurir: nama, platNomor: plat });
      simpanMasterArmada(list);
    }
  }

  function dapatkanPosisiPanel() {
    try {
      const raw = GM_getValue(PANEL_POS_KEY, '') || localStorage.getItem(PANEL_POS_KEY);
      if (!raw) return null;
      const pos = JSON.parse(raw);
      if (typeof pos.top === 'number' && typeof pos.left === 'number') {
        const maxLeft = Math.max(10, window.innerWidth - 398);
        const maxTop = Math.max(10, window.innerHeight - 120);
        return {
          top: Math.min(Math.max(10, pos.top), maxTop),
          left: Math.min(Math.max(10, pos.left), maxLeft)
        };
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function simpanPosisiPanel(top, left) {
    const data = JSON.stringify({ top, left });
    try { GM_setValue(PANEL_POS_KEY, data); } catch (e) {}
    localStorage.setItem(PANEL_POS_KEY, data);
  }

  function resetPosisiPanel() {
    try {
      if (typeof GM_deleteValue === 'function') GM_deleteValue(PANEL_POS_KEY);
      else GM_setValue(PANEL_POS_KEY, '');
    } catch (e) {}
    localStorage.removeItem(PANEL_POS_KEY);
  }

  function aktifkanDraggablePanel(panelEl, handleEl) {
    if (!panelEl || !handleEl || isMobileDevice()) return;

    if (!globalDragListenersAttached) {
      globalDragListenersAttached = true;

      window.addEventListener('mousemove', (e) => {
        if (!activeDragState || !activeDragState.panelEl) return;
        const { panelEl: targetPanel, startX, startY, initialLeft, initialTop } = activeDragState;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const newLeft = Math.min(Math.max(8, initialLeft + dx), window.innerWidth - targetPanel.offsetWidth - 8);
        const newTop = Math.min(Math.max(8, initialTop + dy), window.innerHeight - 60);
        targetPanel.style.left = `${newLeft}px`;
        targetPanel.style.top = `${newTop}px`;
      });

      window.addEventListener('mouseup', () => {
        if (!activeDragState || !activeDragState.panelEl) return;
        const rect = activeDragState.panelEl.getBoundingClientRect();
        simpanPosisiPanel(Math.round(rect.top), Math.round(rect.left));
        activeDragState = null;
      });
    }

    handleEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      const rect = panelEl.getBoundingClientRect();
      panelEl.style.right = 'auto';
      panelEl.style.left = `${rect.left}px`;
      panelEl.style.top = `${rect.top}px`;
      activeDragState = {
        panelEl,
        startX: e.clientX,
        startY: e.clientY,
        initialLeft: rect.left,
        initialTop: rect.top
      };
      e.preventDefault();
    });
  }

  function dapatkanTypingSpeedLevel() {
    try { return String(GM_getValue(TYPING_SPEED_KEY, '50') || '50'); }
    catch (e) { return localStorage.getItem(TYPING_SPEED_KEY) || '50'; }
  }

  function simpanTypingSpeedLevel(val) {
    try { GM_setValue(TYPING_SPEED_KEY, String(val)); } catch (e) {}
    localStorage.setItem(TYPING_SPEED_KEY, String(val));
  }

  function formatSpeedText(value) {
    const val = String(value);
    if (val === '0') return '⚡ Instant (Tanpa Jeda)';
    if (val === '25') return '🚀 Cepat (Jeda Minimal)';
    if (val === '75') return '👤 Human Realistis (Ketik Alami)';
    return '⚖️ Seimbang (Direkomendasikan)';
  }

  function dapatkanAutoKurirMBG() {
    return dapatkanBoolPref(AUTO_KURIR_KEY, true);
  }

  function simpanAutoKurirMBG(val) {
    simpanBoolPref(AUTO_KURIR_KEY, val);
  }

  function dapatkanPanelMinimized() {
    return dapatkanBoolPref(MINIMIZE_KEY, false);
  }

  function simpanPanelMinimized(val) {
    simpanBoolPref(MINIMIZE_KEY, val);
  }

  function dapatkanNamaSPPG() {
    try {
      return secureGetGM(SPPG_NAME_KEY, '') || localStorage.getItem(SPPG_NAME_KEY) || '';
    } catch (e) {
      return localStorage.getItem(SPPG_NAME_KEY) || '';
    }
  }

  /* Validasi & normalisasi nama SPPG: wajib, format "SPPG <NAMA UNIT>" huruf kapital */
  function validasiNamaSPPG(raw) {
    let v = String(raw || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!v) return { ok: false, msg: 'Nama SPPG wajib diisi.' };
    if (!/^[A-Z0-9 .,'\-\/()]+$/.test(v)) return { ok: false, msg: 'Gunakan huruf, angka, spasi, titik, koma, tanda hubung atau tanda kurung saja.' };
    v = v.replace(/^SPPG\b[\s.:\-]*/, '').trim();
    if (!/[A-Z]{3,}/.test(v)) return { ok: false, msg: 'Tulis nama unit yang lengkap, mis. SPPG MEDAN KOTA.' };
    if (/(.)\1{4,}/.test(v)) return { ok: false, msg: 'Nama SPPG tidak valid (karakter berulang).' };
    const full = 'SPPG ' + v;
    if (full.length < 10) return { ok: false, msg: 'Nama SPPG terlalu pendek. Contoh: SPPG MEDAN KOTA.' };
    if (full.length > 80) return { ok: false, msg: 'Nama SPPG maksimal 80 karakter.' };
    return { ok: true, val: full };
  }

  function simpanNamaSPPG(nama) {
    secureSetGM(SPPG_NAME_KEY, nama);
    localStorage.setItem(SPPG_NAME_KEY, nama);
    kirimNamaSPPGKeDatabase(nama);
  }

  function kirimNamaSPPGKeDatabase(nama) {
    const devId = dapatkanDeviceID();
    const token = dapatkanAuthToken();
    const userId = dapatkanUserIdAktif();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    msXhr({
      method: 'POST',
      url: getVercelApiUrl(),
      headers: headers,
      data: JSON.stringify({
        action: 'register_sppg',
        device_id: devId,
        user_id: userId,
        sppg_name: nama
      }),
      onerror: () => console.warn('[Autofill] Gagal sinkronisasi nama SPPG.')
    });
  }

  function dapatkanDeviceID() {
    try {
      let devId = secureGetGM(DEVICE_STORAGE_KEY, '');
      if (!devId) {
        const hashAcak = Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();
        devId = `DEV-${hashAcak.slice(0, 4)}-${hashAcak.slice(4)}`;
        secureSetGM(DEVICE_STORAGE_KEY, devId);
      }
      return devId;
    } catch (e) {
      return 'DEV-DEFAULT-KEY';
    }
  }

  function buatLicenseKey(expDate, deviceId, client = 'User') {
    const nonce = Math.floor(Math.random() * 16777215).toString(16).toUpperCase();
    const salt = getSecretSalt();
    const sig = _0xVault.sign(`${expDate}|${deviceId}|${nonce}`);
    const payload = `${expDate}|${deviceId}|${client}|${salt}|${nonce}|${sig}`;
    return `MIND-${_0xVault.enc(payload).slice(5)}`;
  }

  function formatTanggalIndo(tanggalStr) {
    if (!tanggalStr || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalStr)) return tanggalStr || '-';
    if (/^2099-/.test(tanggalStr)) return 'Lifetime';
    const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const [yyyy, mm, dd] = tanggalStr.split('-');
    return `${dd} ${bulan[parseInt(mm, 10) - 1]} ${yyyy}`;
  }

  function hitungSisaHari(tanggalStr) {
    if (!tanggalStr || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalStr)) return null;
    const targetDate = new Date(tanggalStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24));
  }

  /* ============================================================================
   * 6. MINDSPACE AI ENGINE (SMART SCHEDULE, FUZZY DOM MATCHER, WA PARSER & AI SUPPORT)
   * ============================================================================ */
  // 6A. Algoritma AI: Penyusun Jadwal Anti-Konflik Berbasis Batas Waktu & Ritase
  function aiGenerateJadwalCerdas(kpm) {
    const mBatas = jamKeMenit(kpm?.batasWaktu || '10:00') ?? 600;
    const ritase = Math.max(1, parseInt(kpm?.ritase || '1', 10) || 1);
    const offsetRitase = (ritase - 1) * 45;

    const mBerangkat = mBatas + offsetRitase;
    const mTiba = mBerangkat + 25;
    const mAmbil = mTiba + 90;
    const mKembali = mAmbil + 30;
    const mCuci = mKembali + 20;

    return {
      jamKeberangkatan: menitKeJam(mBerangkat),
      jamTibaTujuan: menitKeJam(mTiba),
      jamJadwalPengambilan: menitKeJam(mAmbil),
      jamOmprengKembaliSPPG: menitKeJam(mKembali),
      jamMulaiCuci: menitKeJam(mCuci)
    };
  }

  function aiOptimasiSemuaJadwalKPM() {
    if (dataPenugasan.length === 0) {
      tampilkanToast('Belum ada data KPM untuk dioptimasi.', 'warning');
      return;
    }
    let diperbarui = 0;
    dataPenugasan.forEach((kpm, idx) => {
      if (!kpm.ritase) kpm.ritase = String(Math.floor(idx / 5) + 1);
      const jadwalBaru = aiGenerateJadwalCerdas(kpm);
      Object.assign(kpm, jadwalBaru);
      diperbarui++;
    });
    simpanData(dataPenugasan);
    catatAktivitas(`AI Smart Schedule mengoptimasi ${diperbarui} jadwal KPM`, 'success');
    tampilkanToast(`AI berhasil menyusun jadwal anti-konflik untuk ${diperbarui} KPM!`, 'success');
    renderPanel();
  }

  // 6B. Algoritma AI: Fuzzy Semantic DOM Field Matcher (Auto-Healing Selector)
  function aiSkorKemiripanTeks(teksSumber, kataKunciList) {
    const norm = String(teksSumber || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
    if (!norm) return 0;
    let skor = 0;
    for (const kw of kataKunciList) {
      const k = kw.toLowerCase();
      if (norm === k) skor += 100;
      else if (norm.includes(k)) skor += 55;
      else {
        const tokens = k.split(/\s+/);
        const matchTokens = tokens.filter((t) => t.length > 2 && norm.includes(t)).length;
        skor += (matchTokens / Math.max(1, tokens.length)) * 35;
      }
    }
    return skor;
  }

  function aiCariInputDenganFuzzy(kataKunciList, tipeDiizinkan = ['text', 'number', 'time']) {
    if (!dapatkanAiAutoHeal()) return null;
    const kandidat = [...document.querySelectorAll('input')].filter(
      (inp) => !inp.closest('#sipgn-autofill-panel') && !inp.closest('.ms-ui-root') && !inp.disabled && !inp.readOnly && inp.offsetParent !== null && tipeDiizinkan.includes((inp.type || 'text').toLowerCase())
    );

    let terbaik = null;
    let skorTertinggi = 30; // Ambang batas kepercayaan minimal

    for (const inp of kandidat) {
      const labelEl = inp.id ? document.querySelector(`label[for="${CSS.escape(inp.id)}"]`) : inp.closest('label');
      const parentText = inp.parentElement?.parentElement?.innerText || '';
      const gabunganMeta = `${labelEl?.textContent || ''} ${inp.placeholder || ''} ${inp.name || ''} ${inp.id || ''} ${inp.getAttribute('aria-label') || ''} ${parentText.slice(0, 90)}`;
      const skor = aiSkorKemiripanTeks(gabunganMeta, kataKunciList);
      if (skor > skorTertinggi) {
        skorTertinggi = skor;
        terbaik = inp;
      }
    }
    return terbaik;
  }

  // 6C. Algoritma AI: WhatsApp Schedule Parser (Teks Broadcast -> Array Data KPM)
  function aiParseTeksWhatsAppLokal(rawText) {
    const baris = String(rawText || '').split(/\r?\n/).map((b) => b.trim()).filter(Boolean);
    const hasil = [];
    let current = null;
    let defaultKurir = '';
    let defaultPlat = '';
    let defaultRitase = '1';

    for (const line of baris) {
      // Tangkap header global jika ada (mis. "Kurir: Budi | Plat: BK 1234 AB | Ritase 1")
      const globalKurir = line.match(/^(?:kurir|driver|pengemudi)\s*[:=\-]\s*([a-zA-Z\s\.]+)$/i);
      if (globalKurir && !current) {
        defaultKurir = globalKurir[1].trim().toUpperCase();
        continue;
      }
      const globalPlat = line.match(/^(?:plat|nopol|kendaraan)\s*[:=\-]\s*([A-Z0-9\s]+)$/i);
      if (globalPlat && !current) {
        defaultPlat = globalPlat[1].replace(/\s+/g, '').toUpperCase();
        continue;
      }
      const globalRit = line.match(/^ritase\s*[:=\-]?\s*(\d+)$/i);
      if (globalRit && !current) {
        defaultRitase = globalRit[1];
        continue;
      }

      // Deteksi baris nama Sekolah / Posyandu / KPM
      const bersihPrefix = line.replace(/^(?:\d+[\.\)]\s*|[-•*✅🏫👶]\s*)+/, '').trim();
      const isDataField = /^(?:porsi|besar|kecil|balita|busui|menyusui|bumil|hamil|total|kurir|driver|plat|nopol|jam|waktu|batas|ritase)\b/i.test(bersihPrefix);

      if (!isDataField && /[a-zA-Z]{3,}/.test(bersihPrefix)) {
        const inlinePorsi = bersihPrefix.match(/^(.+?)\s*[-–:|]\s*(\d+)\s*(?:porsi|pax|box)?$/i);
        if (current && current.sekolah) hasil.push(current);

        const namaSekolah = (inlinePorsi ? inlinePorsi[1] : bersihPrefix).trim();
        const porsiOtomatis = inlinePorsi ? inlinePorsi[2] : '0';

        current = {
          sekolah: namaSekolah,
          ritase: defaultRitase,
          batasWaktu: '10:00',
          porsiBesar: porsiOtomatis,
          porsiKecil: '0',
          porsiBalita: '',
          porsiIbuMenyusui: '',
          porsiIbuHamil: '',
          namaKurir: defaultKurir,
          platNomor: defaultPlat,
          omprengKembaliAktual: '',
          omprengDicuciAktual: '',
          catatanSelisih: '',
          terpakai: false,
          statusProses: 'belum',
          ...aiGenerateJadwalCerdas({ batasWaktu: '10:00', ritase: defaultRitase })
        };
        continue;
      }

      if (!current) continue;

      const mRitase = line.match(/ritase\s*[:=\-]?\s*(\d+)/i);
      const mBesar = line.match(/(?:porsi\s*)?(?:besar|pb|sma|smp|sd\s*besar)\s*[:=\-]?\s*(\d+)/i);
      const mKecil = line.match(/(?:porsi\s*)?(?:kecil|pk|tk|paud|sd\s*kecil)\s*[:=\-]?\s*(\d+)/i);
      const mBalita = line.match(/balita\s*[:=\-]?\s*(\d+)/i);
      const mBusui = line.match(/(?:busui|ibu\s*menyusui|menyusui)\s*[:=\-]?\s*(\d+)/i);
      const mBumil = line.match(/(?:bumil|ibu\s*hamil|hamil)\s*[:=\-]?\s*(\d+)/i);
      const mTotal = line.match(/(?:total|jumlah|porsi)\s*[:=\-]?\s*(\d+)/i);
      const mKurir = line.match(/(?:kurir|driver|pengemudi)\s*[:=\-]\s*([a-zA-Z\s\.]+)/i);
      const mPlat = line.match(/\b([A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{1,3})\b/);
      const mJam = line.match(/\b(\d{1,2}[:.]\d{2})\b/);

      if (mRitase) current.ritase = mRitase[1];
      if (mBesar) current.porsiBesar = mBesar[1];
      if (mKecil) current.porsiKecil = mKecil[1];
      if (mBalita) current.porsiBalita = mBalita[1];
      if (mBusui) current.porsiIbuMenyusui = mBusui[1];
      if (mBumil) current.porsiIbuHamil = mBumil[1];
      if (mTotal && current.porsiBesar === '0' && current.porsiKecil === '0' && !current.porsiBalita) {
        current.porsiBesar = mTotal[1];
      }
      if (mKurir) current.namaKurir = mKurir[1].trim().toUpperCase();
      if (mPlat) current.platNomor = mPlat[1].replace(/\s+/g, '').toUpperCase();
      if (mJam) {
        current.batasWaktu = normalisasiFormatJam(mJam[1]) || '10:00';
      }
      Object.assign(current, aiGenerateJadwalCerdas(current));
    }

    if (current && current.sekolah) hasil.push(current);
    return hasil;
  }

  function tampilkanModalAiWaParser() {
    const overlay = buatOverlayModal('sipgn-ai-wa-modal');
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding: 22px; border-radius: 24px; width: 520px; max-width: 94vw; max-height: 88vh; overflow-y: auto; text-align: left;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid var(--ms-border);">
          <div>
            <h3 style="margin:0; font-size:15.5px; font-weight:800;">🤖 AI WhatsApp Schedule Parser</h3>
            <div style="font-size:11px; color:var(--ms-text-muted);">Tempel pesan jadwal distribusi dari WhatsApp untuk otomatis diubah jadi KPM</div>
          </div>
          <button id="ms-close-wa-modal" class="ms-btn ms-btn-ghost" style="width:28px; height:28px; border-radius:50%; padding:0;">✕</button>
        </div>

        <div class="ms-bento" style="padding:10px 12px; margin-bottom:10px; font-size:10.5px; color:var(--ms-text-sub); background:color-mix(in srgb, var(--ms-cyan) 6%, transparent); border-color:color-mix(in srgb, var(--ms-cyan) 24%, transparent);">
          <b>Contoh format yang didukung:</b><br>
          <span style="font-family:var(--ms-font-mono); color:var(--ms-text-muted);">
            1. SMAN 1 MEDAN<br>
            Besar: 120, Kecil: 80, Jam: 09:30<br>
            Kurir: BUDI | BK 1234 ABC<br>
            2. POSYANDU MELATI<br>
            Balita: 35, Busui: 15, Bumil: 10
          </span>
        </div>

        <textarea id="ms-wa-raw-input" class="ms-textarea ms-scroll" rows="7" placeholder="Tempel (paste) teks jadwal distribusi WhatsApp di sini..." style="resize:vertical; margin-bottom:10px;"></textarea>

        <div id="ms-wa-preview-box" style="margin-bottom:12px;"></div>

        <div style="display:flex; gap:8px;">
          <button id="ms-wa-btn-preview" class="ms-btn ms-btn-ghost" style="flex:1; padding:10px;">🔍 Pratinjau</button>
          <button id="ms-wa-btn-ai" class="ms-btn ms-btn-ghost" style="flex:1; padding:10px;">🤖 Parse dengan AI</button>
          <button id="ms-wa-btn-import" class="ms-btn ms-btn-aurora" style="flex:1.4; padding:10px;">✨ Ekstrak & Simpan ke Daftar KPM</button>
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);

    const textarea = document.getElementById('ms-wa-raw-input');
    const previewBox = document.getElementById('ms-wa-preview-box');
    textarea.focus();

    const renderPreview = () => {
      const parsed = aiParseTeksWhatsAppLokal(textarea.value);
      if (parsed.length === 0) {
        previewBox.innerHTML = `<div style="font-size:11px; color:var(--ms-amber); padding:6px 0;">⚠️ Belum ada baris KPM yang terdeteksi. Pastikan setiap nama sekolah/posyandu berada pada baris tersendiri.</div>`;
        return [];
      }
      previewBox.innerHTML = `
        <div class="ms-bento ms-scroll" style="padding:10px; max-height:150px; overflow-y:auto;">
          <div style="font-size:10.5px; font-weight:800; color:var(--ms-emerald); margin-bottom:6px;">✅ Terdeteksi ${parsed.length} KPM (Jadwal Otomatis Disusun AI):</div>
          ${parsed.map((p) => `
            <div style="font-size:11px; padding:4px 0; border-bottom:1px dashed var(--ms-border); display:flex; justify-content:space-between;">
              <b>${escapeHtml(p.sekolah)}</b>
              <span style="font-family:var(--ms-font-mono); color:var(--ms-cyan);">${hitungTotalPorsi(p)} porsi • ${p.jamKeberangkatan}</span>
            </div>
          `).join('')}
        </div>
      `;
      return parsed;
    };

    document.getElementById('ms-close-wa-modal').onclick = () => overlay.remove();
    document.getElementById('ms-wa-btn-preview').onclick = renderPreview;
    document.getElementById('ms-wa-btn-ai').onclick = () => {
      const t = textarea.value.trim();
      if (!t) { tampilkanToast('Tempel teks WhatsApp dahulu.', 'warning'); return; }
      aiPromptTertunda = 'Parse teks jadwal WhatsApp berikut menjadi daftar KPM dan usulkan penambahannya (usulkan_tambah_dari_wa dengan parameter daftar). Periksa konflik dan data janggal pada hasilnya; jangan mengarang angka yang tidak ada di teks.\n\n---\n' + t.slice(0, 6000);
      overlay.remove(); activeTab = 'ai'; renderPanel();
    };
    document.getElementById('ms-wa-btn-import').onclick = () => {
      const parsed = renderPreview();
      if (parsed.length === 0) return;
      parsed.forEach((p) => tambahPresetArmadaJikaBaru(p.namaKurir, p.platNomor));
      dataPenugasan = [...dataPenugasan, ...parsed];
      if (indexTerpilih === -1) indexTerpilih = 0;
      simpanData(dataPenugasan);
      catatAktivitas(`AI Parser mengekstrak ${parsed.length} KPM dari WhatsApp`, 'success');
      tampilkanToast(`Berhasil menambahkan ${parsed.length} KPM dari teks WhatsApp!`, 'success');
      overlay.remove();
      activeTab = 'daftar';
      renderPanel();
    };
  }

  // 6D. AI Support Assistant (100% Direct Vercel Gemini API)
  function tanyaMindspaceAI(pertanyaan) {
    return new Promise((resolve) => {
      const kpmAktif = indexTerpilih >= 0 ? dataPenugasan[indexTerpilih] : null;
      const konteks = {
        version: CURRENT_VERSION,
        url: location.pathname,
        sppg: dapatkanNamaSPPG(),
        totalKpm: dataPenugasan.length,
        totalPorsi: dataPenugasan.reduce((a, c) => a + hitungTotalPorsi(c), 0),
        selisihCount: dataPenugasan.filter((d) => hitungSelisihOmpreng(d).adaSelisih).length,
        kpmAktif: kpmAktif ? {
          sekolah: kpmAktif.sekolah,
          porsi: hitungTotalPorsi(kpmAktif),
          status: kpmAktif.statusProses,
          konflik: periksaKonflikPreFlight(kpmAktif)
        } : null,
        recentLogs: activityLogs.slice(0, 6)
      };

      const token = dapatkanAuthToken();
      if (!token) {
        return resolve('⚠️ Sesi login MindHUB tidak ditemukan. Silakan buka tab **⚙️ Sistem → Logout** lalu login ulang.');
      }

      msXhr({
        method: 'POST',
        url: getAiApiUrl(),
        timeout: 20000,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        data: JSON.stringify({
          prompt: pertanyaan,
          scope: 'userscript',
          token: token,
          context: konteks,
          device_id: dapatkanDeviceID()
        }),
        onload: (res) => {
          try {
            const json = JSON.parse(res.responseText);
            if (res.status === 200 && json && json.reply) {
              return resolve(json.reply);
            }
            const errMsg = json?.error || json?.message || `Server merespons status HTTP ${res.status}`;
            catatAktivitas(`AI API Error: ${errMsg}`, 'error');
            return resolve(`❌ **Gagal memproses dari server AI (HTTP ${res.status}):** ${errMsg}`);
          } catch (e) {
            const snippet = (res.responseText || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
            catatAktivitas(`AI API Non-JSON (HTTP ${res.status})`, 'error');
            return resolve(`❌ **Respon server bukan JSON (HTTP ${res.status}).** Detail: \`${snippet || 'Kosong / Rute 404/500 Vercel'}\``);
          }
        },
        onerror: () => {
          catatAktivitas('AI API Network Error', 'error');
          resolve('❌ **Gagal terhubung ke server Mindspace AI.** Periksa koneksi internet kamu lalu coba kirim ulang.');
        },
        ontimeout: () => {
          catatAktivitas('AI API Timeout', 'error');
          resolve('⏳ **Waktu tunggu habis (Timeout).** Server AI terlalu lama merespons, silakan coba lagi.');
        }
      });
    });
  }

  /* ============================================================================
   * 6B. MINDSPACE AI AGEN (v3.2) — asisten dengan alat (tool-calling)
   *  - Alat baca langsung membaca data lokal Anda.
   *  - Alat "usulkan_*" hanya menyiapkan perubahan: Anda yang menyetujui di layar.
   *  - Tidak ada alat yang menyentuh form SIPGN, tombol Simpan, foto, atau jam sistem.
   * ============================================================================ */
  let aiAgenContents = [];
  let aiAgenImgs = [];
  function agenKecilkanGambar(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Pilih file gambar.'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Gagal membaca gambar.'));
      fr.onload = () => { const im = new Image(); im.onerror = () => reject(new Error('Gambar tidak valid.')); im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const u = c.toDataURL('image/jpeg', 0.82); resolve({ mimeType: 'image/jpeg', data: u.split(',')[1], url: u }); }; im.src = fr.result; };
      fr.readAsDataURL(file);
    });
  }
  const AGEN_FIELD_JAM = ['jamKeberangkatan', 'jamTibaTujuan', 'jamJadwalPengambilan', 'jamOmprengKembaliSPPG', 'jamMulaiCuci', 'batasWaktu'];
  const AGEN_FIELD_ANGKA = ['porsiBesar', 'porsiKecil', 'porsiBalita', 'porsiIbuMenyusui', 'porsiIbuHamil', 'omprengKembaliAktual', 'omprengDicuciAktual', 'ritase'];
  const AGEN_FIELD_TEKS = ['namaKurir', 'platNomor', 'catatanSelisih'];
  const AGEN_FIELD_LABEL = { jamKeberangkatan: 'Jam berangkat', jamTibaTujuan: 'Jam tiba', jamJadwalPengambilan: 'Jadwal pengambilan', jamOmprengKembaliSPPG: 'Ompreng kembali', jamMulaiCuci: 'Mulai cuci', batasWaktu: 'Batas waktu', ritase: 'Ritase', porsiBesar: 'Porsi besar', porsiKecil: 'Porsi kecil', porsiBalita: 'Porsi balita', porsiIbuMenyusui: 'Ibu menyusui', porsiIbuHamil: 'Ibu hamil', omprengKembaliAktual: 'Ompreng kembali (aktual)', omprengDicuciAktual: 'Ompreng dicuci (aktual)', namaKurir: 'Kurir', platNomor: 'Plat', catatanSelisih: 'Catatan selisih' };

  function agenRingkasKPM(d, i) {
    const s = hitungSelisihOmpreng(d);
    return { no: i + 1, sekolah: d.sekolah, porsi: hitungTotalPorsi(d), besar: Number(d.porsiBesar || 0), kecil: Number(d.porsiKecil || 0), status: d.statusProses || 'belum', kurir: d.namaKurir || '', plat: d.platNomor || '', ritase: d.ritase || '', berangkat: d.jamKeberangkatan || '', tiba: d.jamTibaTujuan || '', kembali: d.jamOmprengKembaliSPPG || '', batas: d.batasWaktu || '', libur: sedangLibur(d) ? `${d.liburDari}..${d.liburSampai}` : '', selisihOmpreng: s.adaSelisih ? { dikirim: s.dikirim, kembali: s.kembali, dicuci: s.dicuci } : null };
  }
  function agenCariIndex(nama) {
    const q = normNamaKPM(nama);
    if (!q) return -1;
    let idx = dataPenugasan.findIndex((d) => normNamaKPM(d.sekolah) === q);
    if (idx >= 0) return idx;
    const hit = dataPenugasan.map((d, i) => ({ i, n: normNamaKPM(d.sekolah) })).filter((x) => x.n.includes(q) || q.includes(x.n));
    if (hit.length === 1) return hit[0].i;
    if (hit.length > 1) return -2;
    const tok = q.split(' ').filter((t) => t.length > 1);
    const sk = dataPenugasan.map((d, i) => ({ i, k: tok.filter((t) => normNamaKPM(d.sekolah).includes(t)).length })).filter((x) => x.k > 0).sort((a, b) => b.k - a.k);
    if (sk.length && (sk.length === 1 || sk[0].k > sk[1].k)) return sk[0].i;
    return sk.length ? -2 : -1;
  }
  function agenJamValid(v) { const j = normalisasiFormatJam(v); return j && jamKeMenit(j) !== null ? j : null; }
  function agenTanggalValid(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(new Date(v + 'T00:00:00')) ? String(v) : null; }

  const AGEN_TOOLS_DECL = [
    { name: 'ringkasan_data', description: 'Ringkasan seluruh data KPM: jumlah, total porsi, hitungan per status, per kurir, yang libur, dan yang punya selisih ompreng.', parameters: { type: 'object', properties: {} } },
    { name: 'cari_kpm', description: 'Cari daftar KPM (maks 25). Filter opsional: kata kunci nama sekolah, status (belum/pengantaran/pengembalian/pencucian), kurir.', parameters: { type: 'object', properties: { query: { type: 'string' }, status: { type: 'string' }, kurir: { type: 'string' } } } },
    { name: 'detail_kpm', description: 'Detail lengkap satu KPM berdasarkan nama sekolah (pencocokan fuzzy).', parameters: { type: 'object', properties: { sekolah: { type: 'string' } }, required: ['sekolah'] } },
    { name: 'audit_konflik', description: 'Periksa semua KPM untuk konflik: porsi 0, urutan jam tidak logis, dan sejenisnya.', parameters: { type: 'object', properties: {} } },
    { name: 'analisis_selisih_ompreng', description: 'Daftar KPM dengan selisih ompreng (dikirim vs kembali vs dicuci), agregat per kurir, dan total selisih.', parameters: { type: 'object', properties: {} } },
    { name: 'statistik_porsi', description: 'Statistik porsi: total per kategori, rata-rata, KPM terbesar/terkecil.', parameters: { type: 'object', properties: {} } },
    { name: 'daftar_libur', description: 'Daftar KPM yang memiliki rentang libur (aktif, akan datang, atau lewat).', parameters: { type: 'object', properties: {} } },
    { name: 'ambil_catatan', description: 'Ambil catatan harian pada tanggal tertentu (YYYY-MM-DD, default hari ini).', parameters: { type: 'object', properties: { tanggal: { type: 'string' } } } },
    { name: 'simpan_catatan', description: 'Simpan/ubah catatan harian pengguna (maks 600 karakter). Teks kosong menghapus catatan.', parameters: { type: 'object', properties: { teks: { type: 'string' }, tanggal: { type: 'string' } }, required: ['teks'] } },
    { name: 'usulkan_ubah_kpm', description: 'Usulkan perubahan data satu KPM. Bidang yang boleh: jamKeberangkatan, jamTibaTujuan, jamJadwalPengambilan, jamOmprengKembaliSPPG, jamMulaiCuci, batasWaktu (format HH:MM), ritase, porsiBesar, porsiKecil, porsiBalita, porsiIbuMenyusui, porsiIbuHamil, omprengKembaliAktual, omprengDicuciAktual, namaKurir, platNomor, catatanSelisih. Pengguna harus menyetujui.', parameters: { type: 'object', properties: { sekolah: { type: 'string' }, perubahan: { type: 'object', description: 'pasangan bidang:nilai' } }, required: ['sekolah', 'perubahan'] } },
    { name: 'usulkan_libur', description: 'Usulkan rentang libur sebuah KPM (YYYY-MM-DD). Kosongkan dari/sampai untuk menghapus libur.', parameters: { type: 'object', properties: { sekolah: { type: 'string' }, dari: { type: 'string' }, sampai: { type: 'string' } }, required: ['sekolah'] } },
    { name: 'usulkan_geser_jam', description: 'Usulkan menggeser jam rencana (berangkat, tiba, pengambilan, ompreng kembali) sebesar N menit (-180..180) untuk KPM tertentu atau semua KPM milik satu kurir.', parameters: { type: 'object', properties: { menit: { type: 'number' }, kurir: { type: 'string' }, sekolah: { type: 'array', items: { type: 'string' } } }, required: ['menit'] } },
    { name: 'usulkan_tambah_dari_wa', description: 'Usulkan penambahan KPM baru. Isi "teks" dengan pesan WhatsApp mentah (diparse lokal) ATAU "daftar" berisi objek {sekolah, porsiBesar, porsiKecil, namaKurir, platNomor, ritase, batasWaktu}.', parameters: { type: 'object', properties: { teks: { type: 'string' }, daftar: { type: 'array', items: { type: 'object' } } } } },
    { name: 'pilih_kpm_aktif', description: 'Jadikan satu KPM sebagai KPM aktif di panel (tidak mengubah data).', parameters: { type: 'object', properties: { sekolah: { type: 'string' } }, required: ['sekolah'] } },
    { name: 'log_aktivitas', description: 'Log aktivitas skrip terbaru (untuk diagnosa).', parameters: { type: 'object', properties: { jumlah: { type: 'number' } } } },
    { name: 'saran_urutan', description: 'Susun urutan kerja yang disarankan untuk KPM yang belum diproses, berdasarkan batas waktu dan jam berangkat.', parameters: { type: 'object', properties: {} } },
    { name: 'buat_laporan_harian', description: 'Buat teks rekap harian siap bagikan (WhatsApp) dari data saat ini.', parameters: { type: 'object', properties: {} } },
    { name: 'usulkan_rapikan_data', description: 'Usulkan perapian data massal: spasi ganda, huruf nama sekolah (kapital tiap kata), plat nomor kapital tanpa spasi berlebih, format jam HH:MM. Menampilkan pratinjau perubahan untuk disetujui.', parameters: { type: 'object', properties: {} } },
    { name: 'prediksi_jadwal', description: 'Prediksi jam berangkat/tiba/ompreng kembali untuk KPM yang jamnya kosong, dari pola KPM lain berritase sama dan batas waktunya. Hanya menghitung; gunakan usulkan_ubah_kpm untuk menerapkan.', parameters: { type: 'object', properties: { sekolah: { type: 'string' } } } },
    { name: 'deteksi_data_janggal', description: 'Cari data janggal: porsi jauh dari wajar, jam di luar 04:00-18:00, urutan jam salah, nama ganda, KPM tanpa kurir atau porsi.', parameters: { type: 'object', properties: {} } },
    { name: 'saran_pesan_selisih', description: 'Ambil data selisih ompreng satu KPM (atau semua) untuk menyusun pesan sopan ke sekolah.', parameters: { type: 'object', properties: { sekolah: { type: 'string' } } } },
    { name: 'jurnal_harian', description: 'Kumpulkan bahan jurnal hari ini: status KPM, selisih, catatan, aktivitas penting.', parameters: { type: 'object', properties: {} } },
    { name: 'briefing_pagi', description: 'Bahan briefing hari ini: jumlah KPM aktif, libur, yang batasnya dekat dan belum diproses, konflik, catatan hari ini.', parameters: { type: 'object', properties: {} } },
    { name: 'simpan_memori', description: 'Simpan fakta/preferensi tetap pengguna (maks 200 karakter) bila diminta atau jelas permanen.', parameters: { type: 'object', properties: { teks: { type: 'string' } }, required: ['teks'] } },
    { name: 'lihat_memori', description: 'Tampilkan memori jangka panjang pengguna.', parameters: { type: 'object', properties: {} } },
    { name: 'lupakan_memori', description: 'Hapus memori yang mengandung kata kunci (atau semua bila semua=true).', parameters: { type: 'object', properties: { kata_kunci: { type: 'string' }, semua: { type: 'boolean' } } } },
    { name: 'tanya_klarifikasi', description: 'Tanya balik dengan 2-6 pilihan tombol saat permintaan ambigu; hasilnya pilihan pengguna.', parameters: { type: 'object', properties: { pertanyaan: { type: 'string' }, pilihan: { type: 'array', items: { type: 'string' } } }, required: ['pertanyaan', 'pilihan'] } },
    { name: 'usulkan_buat_tiket', description: 'Siapkan tiket bantuan ke admin (butuh persetujuan pengguna). Sertakan judul dan penjelasan jelas; info diagnosis bisa ditambahkan pengguna di formulir.', parameters: { type: 'object', properties: { judul: { type: 'string' }, pesan: { type: 'string' } }, required: ['judul', 'pesan'] } },
    { name: 'cari_duplikat_kpm', description: 'Cari KPM yang kemungkinan duplikat (nama sekolah mirip / ejaan berbeda).', parameters: { type: 'object', properties: {} } },
    { name: 'prediksi_risiko_terlambat', description: 'Beri skor risiko terlambat untuk KPM aktif yang belum diproses berdasarkan sisa waktu, porsi, ritase, dan kurir yang sama.', parameters: { type: 'object', properties: {} } },
    { name: 'deteksi_terlewat', description: 'KPM aktif yang belum diproses padahal batas waktunya sudah lewat atau sangat dekat.', parameters: { type: 'object', properties: {} } },
    { name: 'simulasi_kurir_absen', description: 'Simulasi bila seorang kurir absen: KPM terdampak, beban kurir lain, dan saran pembagian ulang (hanya analisis, tidak mengubah data).', parameters: { type: 'object', properties: { kurir: { type: 'string' } }, required: ['kurir'] } },
    { name: 'pola_kerja', description: 'Pola kerja dari data: beban per kurir, rentang batas waktu, rata-rata porsi, dan kebiasaan yang terdeteksi.', parameters: { type: 'object', properties: {} } },
    { name: 'riwayat_usulan_ai', description: 'Riwayat usulan AI yang disetujui atau ditolak pengguna (30 terakhir).', parameters: { type: 'object', properties: {} } },
    { name: 'usulkan_batalkan_terakhir', description: 'Usulkan membatalkan perubahan data terakhir (undo) dengan persetujuan pengguna.', parameters: { type: 'object', properties: {} } },
    { name: 'baca_form_halaman', description: 'Baca daftar kolom isian yang terlihat di halaman SIPGN saat ini (label, tipe, nilai, opsi). Kolom foto/file/password diabaikan.', parameters: { type: 'object', properties: {} } },
    { name: 'usulkan_isi_form', description: 'Usulkan pengisian kolom form SIPGN dari data KPM pengguna. Pengguna menyetujui; AI TIDAK menekan Simpan, tidak menyentuh foto, dan nilai jam hanya boleh berasal dari data jam KPM yang tersimpan. Panggil baca_form_halaman dulu untuk tahu label kolom.', parameters: { type: 'object', properties: { isian: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, nilai: { type: 'string' } }, required: ['label', 'nilai'] } } }, required: ['isian'] } },
    { name: 'diagnosa_halaman', description: 'Kumpulkan bahan diagnosis: galat JavaScript terakhir, aktivitas peringatan, kemiripan halaman SIPGN dengan acuan, label yang hilang/baru, dan versi skrip.', parameters: { type: 'object', properties: {} } },
    { name: 'cek_kesehatan_skrip', description: 'Periksa kondisi skrip: halaman SIPGN saat ini, apakah tampilan form berubah dari acuan, versi, dan status lisensi.', parameters: { type: 'object', properties: {} } }
  ];

  function agenCatatRiwayat(judul, v) {
    try { const k = 'ms_ai_riwayat_v1', a = JSON.parse(localStorage.getItem(k) || '[]'); a.unshift({ waktu: new Date().toLocaleString('id-ID'), usulan: String(judul).slice(0, 120), hasil: v ? 'disetujui' : 'ditolak' }); localStorage.setItem(k, JSON.stringify(a.slice(0, 30))); } catch (e) { /* abaikan */ }
  }
  function agenNormNama(t) { return String(t || '').toLowerCase().replace(/\b(sdn|sd negeri|sd|smpn|smp negeri|smp|sman|sma negeri|sma|smkn|smk|mi|mts|tk|paud|posyandu|negeri)\b/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function agenJarak(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
  function agenMenitSekarang() { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  function agenRingkasKpm(d, i) { return { i, sekolah: d.sekolah, batas: d.batasWaktu, porsi: hitungTotalPorsi(d), kurir: d.namaKurir || '', status: d.statusProses || 'belum' }; }

  function agenMintaPersetujuan(judul, baris) {
    return new Promise((resolve) => {
      const ov = buatOverlayModal('ms-ai-approve');
      ov.innerHTML = `<div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding:20px; border-radius:22px; width:440px; max-width:94vw; max-height:84vh; overflow:auto;">
        <div style="font-size:11px; font-weight:800; color:var(--ms-cyan); letter-spacing:.06em;">✨ USULAN MINDSPACE AI</div>
        <h3 style="margin:4px 0 10px; font-size:15px; font-weight:800;">${escapeHtml(judul)}</h3>
        <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:14px;">${baris.map((b) => `<div style="font-size:11.5px; padding:8px 10px; border-radius:10px; background:rgba(255,255,255,.05); line-height:1.5;">${b}</div>`).join('')}</div>
        <div style="display:flex; gap:8px;"><button id="ms-ai-no" class="ms-btn ms-btn-ghost" style="flex:1;">Tolak</button><button id="ms-ai-yes" class="ms-btn ms-btn-cyan" style="flex:1;">✔ Setujui & Terapkan</button></div></div>`;
      bantuAppendKeBody(ov);
      const tutup = (v) => { ov.remove(); agenCatatRiwayat(judul, v); resolve(v); };
      ov.querySelector('#ms-ai-no').onclick = () => tutup(false);
      ov.querySelector('#ms-ai-yes').onclick = () => tutup(true);
    });
  }

  // ---- Logika AI v3.5: pemandu form, diagnosa ----
  const AGEN_GALAT_JS = [];
  try { window.addEventListener('error', (e) => { AGEN_GALAT_JS.unshift({ pesan: String(e.message || '').slice(0, 160), file: String(e.filename || '').split('/').pop().slice(0, 40), waktu: new Date().toLocaleTimeString('id-ID') }); if (AGEN_GALAT_JS.length > 8) AGEN_GALAT_JS.pop(); }); } catch (e) { /* abaikan */ }
  const AGEN_FORM_TERLARANG = /foto|kamera|camera|upload|unggah|file|lampiran|password|kata sandi|simpan|kirim|submit/i;
  function agenKolomForm() {
    const out = [];
    document.querySelectorAll('input, select, textarea').forEach((el) => {
      if (el.closest('[id^="ms-"], .ms-aurora-shell')) return;
      const tipe = (el.type || el.tagName).toLowerCase();
      if (['file', 'password', 'hidden', 'submit', 'button', 'checkbox', 'radio', 'image', 'reset'].includes(tipe)) return;
      if (el.disabled || el.readOnly || !(el.offsetParent || el.getClientRects().length)) return;
      let label = (el.labels && el.labels[0] && el.labels[0].innerText) || el.getAttribute('aria-label') || el.placeholder || el.name || el.id || '';
      if (!label) { const p = el.closest('.form-group, .mb-3, .col, div'); const l = p && p.querySelector('label'); label = l ? l.innerText : ''; }
      label = String(label).replace(/\s+/g, ' ').trim().slice(0, 70);
      if (!label || AGEN_FORM_TERLARANG.test(label) || AGEN_FORM_TERLARANG.test(el.name || '')) return;
      out.push({ el, label, tipe, nilai: String(el.value || '').slice(0, 60), opsi: el.tagName === 'SELECT' ? [...el.options].slice(0, 25).map((o) => o.text.trim()) : undefined });
    });
    return out;
  }
  function agenSetNilai(el, v) {
    if (el.tagName === 'SELECT') {
      const o = [...el.options].find((x) => x.text.trim().toLowerCase() === v.toLowerCase()) || [...el.options].find((x) => x.value === v) || [...el.options].find((x) => x.text.toLowerCase().includes(v.toLowerCase()));
      if (!o) return false; el.value = o.value;
    } else {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const set = Object.getOwnPropertyDescriptor(proto, 'value'); set && set.set ? set.set.call(el, v) : (el.value = v);
    }
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  const AGEN_JAM_TERSIMPAN = () => { const set = new Set(); dataPenugasan.forEach((d) => AGEN_FIELD_JAM.forEach((f) => { const j = agenJamValid(d[f]); if (j) set.add(j); })); return set; };

  const AGEN_IMPL = {
    cari_duplikat_kpm: () => {
      const n = dataPenugasan.map((d, i) => ({ i, k: agenNormNama(d.sekolah), nama: d.sekolah })), out = [];
      for (let a = 0; a < n.length; a++) for (let b = a + 1; b < n.length; b++) {
        if (!n[a].k || !n[b].k) continue;
        const dist = agenJarak(n[a].k, n[b].k), mx = Math.max(n[a].k.length, n[b].k.length);
        if (n[a].k === n[b].k || dist / mx <= 0.2) out.push({ a: n[a].nama, b: n[b].nama, kemiripan: Math.round((1 - dist / mx) * 100) + '%' });
      }
      return { jumlah: out.length, pasangan: out.slice(0, 20) };
    },
    deteksi_terlewat: () => { const m = agenMenitSekarang(); const l = dataPenugasan.map(agenRingkasKpm).filter((x, k) => { const d = dataPenugasan[k]; return x.status === 'belum' && !sedangLibur(d) && jamKeMenit(d.batasWaktu) !== null && jamKeMenit(d.batasWaktu) - m <= 15; }).map((x) => ({ ...x, menitLagi: jamKeMenit(x.batas) - m })).sort((a, b) => a.menitLagi - b.menitLagi); return { sekarang: new Date().toTimeString().slice(0, 5), terlewatAtauMendesak: l.slice(0, 20), sudahLewat: l.filter((x) => x.menitLagi < 0).length }; },
    prediksi_risiko_terlambat: () => {
      const m = agenMenitSekarang(), per = {};
      dataPenugasan.forEach((d) => { if ((d.statusProses || 'belum') === 'belum' && !sedangLibur(d)) { const k = d.namaKurir || '-'; per[k] = (per[k] || 0) + 1; } });
      const out = dataPenugasan.map((d, i) => ({ d, i })).filter(({ d }) => (d.statusProses || 'belum') === 'belum' && !sedangLibur(d) && jamKeMenit(d.batasWaktu) !== null).map(({ d, i }) => {
        const sisa = jamKeMenit(d.batasWaktu) - m, porsi = hitungTotalPorsi(d), antre = per[d.namaKurir || '-'] || 1; let skor = 0; const alasan = [];
        if (sisa < 0) { skor += 60; alasan.push('batas sudah lewat'); } else if (sisa <= 30) { skor += 40; alasan.push('sisa ' + sisa + ' menit'); } else if (sisa <= 60) { skor += 20; alasan.push('sisa kurang dari 1 jam'); }
        if (porsi >= 300) { skor += 15; alasan.push('porsi besar (' + porsi + ')'); }
        if (antre >= 4) { skor += 15; alasan.push('kurir punya ' + antre + ' KPM antre'); }
        if (Number(d.ritase) >= 2) { skor += 10; alasan.push('ritase ' + d.ritase); }
        return { sekolah: d.sekolah, batas: d.batasWaktu, kurir: d.namaKurir || '', risiko: Math.min(100, skor), alasan };
      }).sort((a, b) => b.risiko - a.risiko);
      return { catatan: 'Skor heuristik (0-100) dari sisa waktu, porsi, antrean kurir, ritase.', teratas: out.slice(0, 15) };
    },
    simulasi_kurir_absen: (a) => {
      const q = String(a.kurir || '').toLowerCase().trim(); if (!q) return { galat: 'Sebutkan nama kurir.' };
      const aktif = kpmAktifList(), beban = {};
      aktif.forEach((d) => { const k = d.namaKurir || '(tanpa kurir)'; beban[k] = beban[k] || { kpm: 0, porsi: 0 }; beban[k].kpm++; beban[k].porsi += hitungTotalPorsi(d); });
      const nama = Object.keys(beban).find((k) => k.toLowerCase().includes(q)); if (!nama) return { galat: 'Kurir tidak ditemukan.', kurirAda: Object.keys(beban) };
      const terdampak = aktif.filter((d) => (d.namaKurir || '(tanpa kurir)') === nama).map((d) => ({ sekolah: d.sekolah, batas: d.batasWaktu, porsi: hitungTotalPorsi(d) }));
      const lain = Object.entries(beban).filter(([k]) => k !== nama).map(([k, v]) => ({ kurir: k, ...v })).sort((x, y) => x.porsi - y.porsi);
      const rencana = []; const sim = lain.map((x) => ({ ...x })); terdampak.slice().sort((x, y) => y.porsi - x.porsi).forEach((t) => { sim.sort((x, y) => x.porsi - y.porsi); if (sim[0]) { sim[0].porsi += t.porsi; sim[0].kpm++; rencana.push({ sekolah: t.sekolah, kePengganti: sim[0].kurir }); } });
      return { kurirAbsen: nama, kpmTerdampak: terdampak.length, totalPorsiTerdampak: terdampak.reduce((s, x) => s + x.porsi, 0), terdampak: terdampak.slice(0, 20), bebanKurirLain: lain, sarananPembagian: rencana.slice(0, 20), catatan: 'Hanya simulasi; ubah kurir lewat usulkan_ubah_kpm bila setuju.' };
    },
    pola_kerja: () => {
      const per = {}; dataPenugasan.forEach((d) => { const k = d.namaKurir || '(tanpa kurir)'; per[k] = per[k] || { kpm: 0, porsi: 0, batas: [] }; per[k].kpm++; per[k].porsi += hitungTotalPorsi(d); if (d.batasWaktu) per[k].batas.push(d.batasWaktu); });
      const batas = dataPenugasan.map((d) => jamKeMenit(d.batasWaktu)).filter((x) => x !== null).sort((x, y) => x - y), f = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      const porsi = dataPenugasan.map(hitungTotalPorsi);
      return { totalKpm: dataPenugasan.length, rataRataPorsi: porsi.length ? Math.round(porsi.reduce((x, y) => x + y, 0) / porsi.length) : 0, batasTercepat: batas.length ? f(batas[0]) : null, batasTerlambat: batas.length ? f(batas[batas.length - 1]) : null, perKurir: Object.entries(per).map(([k, v]) => ({ kurir: k, kpm: v.kpm, porsi: v.porsi, batasTerawal: v.batas.sort()[0] || null })), liburHariIni: dataPenugasan.length - kpmAktifList().length };
    },
    riwayat_usulan_ai: () => { try { return { riwayat: JSON.parse(localStorage.getItem('ms_ai_riwayat_v1') || '[]') }; } catch (e) { return { riwayat: [] }; } },
    baca_form_halaman: () => { const k = agenKolomForm(); return { halaman: kunciHalamanSIPGN() || location.pathname, jumlah: k.length, kolom: k.slice(0, 40).map(({ label, tipe, nilai, opsi }) => ({ label, tipe, nilai, opsi })) }; },
    diagnosa_halaman: () => { const k = kunciHalamanSIPGN(); const h = k ? bandingkanHalaman(k, sidikJariHalaman()) : null; return { versi: CURRENT_VERSION, halaman: k || location.pathname, galatJS: AGEN_GALAT_JS, peringatanAktif: alertHalamanSIPGN ? { kemiripan: Math.round((alertHalamanSIPGN.skor || 0) * 100) + '%' } : null, perbandingan: h ? { kemiripan: Math.round((h.skor || 0) * 100) + '%', hilang: (h.hilang || []).slice(0, 12), baru: (h.baru || []).slice(0, 12) } : 'Bukan halaman Tambah Distribusi/Produksi atau belum ada acuan.', aktivitasTerakhir: activityLogs.slice(0, 8), kolomTerbaca: agenKolomForm().length }; },
    ringkasan_data: () => {
      const per = {}, kur = {};
      dataPenugasan.forEach((d) => { per[d.statusProses || 'belum'] = (per[d.statusProses || 'belum'] || 0) + 1; const k = d.namaKurir || '(tanpa kurir)'; kur[k] = kur[k] || { kpm: 0, porsi: 0 }; kur[k].kpm++; kur[k].porsi += hitungTotalPorsi(d); });
      return { totalKpm: dataPenugasan.length, aktifHariIni: kpmAktifList().length, libur: dataPenugasan.length - kpmAktifList().length, totalPorsi: dataPenugasan.reduce((a, c) => a + hitungTotalPorsi(c), 0), perStatus: per, perKurir: kur, adaSelisihOmpreng: dataPenugasan.filter((d) => hitungSelisihOmpreng(d).adaSelisih).length, kpmAktifPanel: indexTerpilih >= 0 && dataPenugasan[indexTerpilih] ? dataPenugasan[indexTerpilih].sekolah : null, sppg: dapatkanNamaSPPG() || null, hari: hariIniWIB() };
    },
    cari_kpm: (a) => {
      const q = normNamaKPM(a.query), kr = normNamaKPM(a.kurir), st = String(a.status || '').toLowerCase();
      const r = dataPenugasan.map((d, i) => agenRingkasKPM(d, i)).filter((x) => (!q || normNamaKPM(x.sekolah).includes(q)) && (!kr || normNamaKPM(x.kurir).includes(kr)) && (!st || x.status === st));
      return { total: r.length, daftar: r.slice(0, 25) };
    },
    detail_kpm: (a) => { const i = agenCariIndex(a.sekolah); if (i === -2) return { galat: 'Nama ambigu, ada beberapa KPM mirip.', kandidat: dataPenugasan.filter((d) => normNamaKPM(d.sekolah).includes(normNamaKPM(a.sekolah).split(' ')[0])).map((d) => d.sekolah).slice(0, 8) }; if (i < 0) return { galat: 'KPM tidak ditemukan.' }; const d = dataPenugasan[i]; return { ...agenRingkasKPM(d, i), jamJadwalPengambilan: d.jamJadwalPengambilan || '', jamMulaiCuci: d.jamMulaiCuci || '', balita: d.porsiBalita || '', ibuMenyusui: d.porsiIbuMenyusui || '', ibuHamil: d.porsiIbuHamil || '', catatanSelisih: d.catatanSelisih || '', konflik: periksaKonflikPreFlight(d) }; },
    audit_konflik: () => { const r = dataPenugasan.map((d, i) => ({ sekolah: d.sekolah, konflik: periksaKonflikPreFlight(d) })).filter((x) => x.konflik.length); return { diperiksa: dataPenugasan.length, bermasalah: r.length, daftar: r.slice(0, 40) }; },
    analisis_selisih_ompreng: () => { const r = dataPenugasan.map((d) => ({ d, s: hitungSelisihOmpreng(d) })).filter((x) => x.s.adaSelisih); const kur = {}; r.forEach((x) => { const k = x.d.namaKurir || '(tanpa kurir)'; kur[k] = (kur[k] || 0) + 1; }); return { jumlah: r.length, totalSelisihKembali: r.reduce((a, x) => a + x.s.selisihKembali, 0), perKurir: kur, daftar: r.slice(0, 30).map((x) => ({ sekolah: x.d.sekolah, kurir: x.d.namaKurir, dikirim: x.s.dikirim, kembali: x.s.kembali, dicuci: x.s.dicuci, selisihKembali: x.s.selisihKembali, selisihCuci: x.s.selisihCuci, catatan: x.d.catatanSelisih || '' })) }; },
    statistik_porsi: () => { const L = kpmAktifList(), tot = (f) => L.reduce((a, d) => a + Number(d[f] || 0), 0), s = L.map((d) => ({ sekolah: d.sekolah, porsi: hitungTotalPorsi(d) })).sort((a, b) => b.porsi - a.porsi); return { kpmAktif: L.length, besar: tot('porsiBesar'), kecil: tot('porsiKecil'), balita: tot('porsiBalita'), ibuMenyusui: tot('porsiIbuMenyusui'), ibuHamil: tot('porsiIbuHamil'), total: s.reduce((a, x) => a + x.porsi, 0), rataRata: L.length ? Math.round(s.reduce((a, x) => a + x.porsi, 0) / L.length) : 0, terbesar: s.slice(0, 5), terkecil: s.slice(-5).reverse() }; },
    daftar_libur: () => ({ hari: hariIniWIB(), daftar: dataPenugasan.filter((d) => d.liburDari && d.liburSampai).map((d) => ({ sekolah: d.sekolah, dari: d.liburDari, sampai: d.liburSampai, sedangLibur: sedangLibur(d) })) }),
    ambil_catatan: (a) => ({ tanggal: agenTanggalValid(a.tanggal) || hariIniWIB(), catatan: ambilCatatanHari(agenTanggalValid(a.tanggal) || undefined) || '' }),
    simpan_catatan: (a) => { const t = agenTanggalValid(a.tanggal) || hariIniWIB(); simpanCatatanHari(t, String(a.teks || '').trim()); catatAktivitas('AI menyimpan catatan harian', 'success'); return { tersimpan: true, tanggal: t }; },
    pilih_kpm_aktif: (a) => { const i = agenCariIndex(a.sekolah); if (i < 0) return { galat: i === -2 ? 'Nama ambigu.' : 'KPM tidak ditemukan.' }; indexTerpilih = i; renderPanel(); return { aktif: dataPenugasan[i].sekolah }; },
    log_aktivitas: (a) => ({ log: activityLogs.slice(0, Math.min(30, Math.max(1, Number(a.jumlah) || 12))) }),
    saran_urutan: () => { const L = dataPenugasan.map((d, i) => ({ d, i })).filter((x) => (x.d.statusProses || 'belum') === 'belum' && !sedangLibur(x.d)); L.sort((a, b) => (jamKeMenit(a.d.batasWaktu) ?? 9999) - (jamKeMenit(b.d.batasWaktu) ?? 9999) || (jamKeMenit(a.d.jamKeberangkatan) ?? 9999) - (jamKeMenit(b.d.jamKeberangkatan) ?? 9999)); return { aturan: 'Urut batas waktu terdekat, lalu jam berangkat paling awal.', urutan: L.slice(0, 40).map((x, n) => ({ urut: n + 1, sekolah: x.d.sekolah, batas: x.d.batasWaktu || '', berangkat: x.d.jamKeberangkatan || '', kurir: x.d.namaKurir || '' })) }; },
    buat_laporan_harian: () => ({ teks: susunLaporanHarian() }),
    prediksi_jadwal: (a) => {
      const med = (arr) => { const x = arr.filter((n) => n !== null && !isNaN(n)).sort((p, q) => p - q); return x.length ? x[Math.floor(x.length / 2)] : null; };
      const target = a.sekolah ? [agenCariIndex(a.sekolah)].filter((i) => i >= 0) : dataPenugasan.map((d, i) => i).filter((i) => !dataPenugasan[i].jamKeberangkatan);
      const hasil = target.slice(0, 20).map((i) => {
        const d = dataPenugasan[i], bw = jamKeMenit(d.batasWaktu); const pola = dataPenugasan.filter((x, k) => k !== i && String(x.ritase) === String(d.ritase) && x.jamKeberangkatan && x.jamTibaTujuan && jamKeMenit(x.batasWaktu) !== null);
        if (bw === null || pola.length < 2) return { sekolah: d.sekolah, galat: 'Data pembanding kurang (butuh >=2 KPM berritase sama dengan jam lengkap).' };
        const mB = med(pola.map((x) => jamKeMenit(x.batasWaktu) - jamKeMenit(x.jamKeberangkatan))), mT = med(pola.map((x) => jamKeMenit(x.batasWaktu) - jamKeMenit(x.jamTibaTujuan)));
        const mK = med(pola.filter((x) => x.jamOmprengKembaliSPPG).map((x) => jamKeMenit(x.jamOmprengKembaliSPPG) - jamKeMenit(x.batasWaktu)));
        return { sekolah: d.sekolah, saran: { jamKeberangkatan: menitKeJam(bw - mB), jamTibaTujuan: menitKeJam(bw - mT), ...(mK !== null ? { jamOmprengKembaliSPPG: menitKeJam(bw + mK) } : {}) }, dasar: `median dari ${pola.length} KPM ritase ${d.ritase}` };
      });
      return { catatan: 'Ini prediksi dari pola, bukan fakta. Pastikan sesuai rencana nyata sebelum diterapkan.', hasil };
    },
    deteksi_data_janggal: () => {
      const L = dataPenugasan, por = L.map((d) => hitungTotalPorsi(d)).filter((n) => n > 0).sort((a, b) => a - b), md = por.length ? por[Math.floor(por.length / 2)] : 0, temuan = [];
      const nama = {}; L.forEach((d) => { const k = normNamaKPM(d.sekolah); nama[k] = (nama[k] || 0) + 1; });
      L.forEach((d) => { const t = hitungTotalPorsi(d), j = (f) => { const m = jamKeMenit(d[f]); return m; };
        if (nama[normNamaKPM(d.sekolah)] > 1) temuan.push({ sekolah: d.sekolah, masalah: 'Nama ganda' });
        if (!d.namaKurir) temuan.push({ sekolah: d.sekolah, masalah: 'Belum ada kurir' });
        if (t === 0) temuan.push({ sekolah: d.sekolah, masalah: 'Porsi 0' });
        else if (md && (t > md * 4 || t < md / 5)) temuan.push({ sekolah: d.sekolah, masalah: `Porsi ${t} jauh dari median ${md}` });
        ['jamKeberangkatan', 'jamTibaTujuan', 'jamOmprengKembaliSPPG'].forEach((f) => { const m = j(f); if (m !== null && (m < 240 || m > 1080)) temuan.push({ sekolah: d.sekolah, masalah: `${f} ${d[f]} di luar 04:00-18:00` }); });
        periksaKonflikPreFlight(d).forEach((k) => { if (!/Total porsi bernilai 0/.test(k)) temuan.push({ sekolah: d.sekolah, masalah: k }); }); });
      return { diperiksa: L.length, medianPorsi: md, jumlahTemuan: temuan.length, temuan: temuan.slice(0, 40) };
    },
    saran_pesan_selisih: (a) => { const L = (a.sekolah ? [dataPenugasan[agenCariIndex(a.sekolah)]] : dataPenugasan).filter(Boolean).map((d) => ({ d, s: hitungSelisihOmpreng(d) })).filter((x) => x.s.adaSelisih); return { sppg: dapatkanNamaSPPG() || '', hari: hariIniWIB(), daftar: L.slice(0, 15).map((x) => ({ sekolah: x.d.sekolah, dikirim: x.s.dikirim, kembali: x.s.kembali, dicuci: x.s.dicuci, kurang: Math.max(0, -x.s.selisihKembali), catatan: x.d.catatanSelisih || '' })) }; },
    jurnal_harian: () => ({ tanggal: hariIniWIB(), ringkasan: AGEN_IMPL.ringkasan_data(), selisih: AGEN_IMPL.analisis_selisih_ompreng(), catatanHariIni: ambilCatatanHari() || '', aktivitas: activityLogs.slice(0, 10) }),
    briefing_pagi: () => { const now = new Date(), m = now.getHours() * 60 + now.getMinutes(); const dekat = dataPenugasan.filter((d) => (d.statusProses || 'belum') === 'belum' && !sedangLibur(d) && jamKeMenit(d.batasWaktu) !== null && jamKeMenit(d.batasWaktu) - m <= 90).map((d) => ({ sekolah: d.sekolah, batas: d.batasWaktu, sisaMenit: jamKeMenit(d.batasWaktu) - m })).sort((a, b) => a.sisaMenit - b.sisaMenit); return { hari: hariIniWIB(), jamSekarang: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, ringkasan: AGEN_IMPL.ringkasan_data(), batasDekatBelumDiproses: dekat.slice(0, 15), konflik: AGEN_IMPL.audit_konflik(), catatanHariIni: ambilCatatanHari() || '', libur: AGEN_IMPL.daftar_libur().daftar.filter((x) => x.sedangLibur) }; },
    simpan_memori: (a) => { const t = String(a.teks || '').trim().slice(0, 200); if (!t) return { galat: 'Teks kosong.' }; const m = agenMemMuat(); if (!m.includes(t)) m.push(t); agenMemSimpan(m.slice(-30)); agenMemSinkron(true); return { tersimpan: true, total: Math.min(30, m.length) }; },
    lihat_memori: () => ({ memori: agenMemMuat() }),
    lupakan_memori: async (a) => { let m = agenMemMuat(); if (a.semua && !a.kata_kunci) { if (!await agenMintaPersetujuan('Hapus semua memori AI', ['Seluruh memori akan dihapus.'])) return { status: 'ditolak_pengguna' }; m = []; } else { const k = String(a.kata_kunci || '').toLowerCase(); if (!k) return { galat: 'Sebutkan kata kunci.' }; m = m.filter((x) => !x.toLowerCase().includes(k)); } agenMemSimpan(m); agenMemSinkron(true); return { sisa: m.length }; },
    tanya_klarifikasi: (a) => new Promise((resolve) => {
      const op = (a.pilihan || []).map(String).slice(0, 6); if (op.length < 2) return resolve({ galat: 'Butuh minimal 2 pilihan.' });
      const ov = buatOverlayModal('ms-ai-clarify');
      ov.innerHTML = `<div class="ms-aurora-shell ms-modal-box" style="padding:20px; border-radius:22px; width:400px; max-width:94vw;"><h3 style="margin:0 0 10px; font-size:15px; font-weight:800;">${escapeHtml(a.pertanyaan || 'Pilih salah satu')}</h3><div style="display:flex; flex-direction:column; gap:6px;">${op.map((x, i) => `<button class="ms-btn ms-btn-ghost" data-o="${i}" style="text-align:left;">${escapeHtml(x)}</button>`).join('')}<button class="ms-btn ms-btn-ghost" data-o="-1" style="opacity:.7;">Batal</button></div></div>`;
      bantuAppendKeBody(ov);
      ov.onclick = (e) => { const b = e.target.closest('[data-o]'); if (!b) return; ov.remove(); resolve(b.dataset.o === '-1' ? { dipilih: null, status: 'dibatalkan' } : { dipilih: op[+b.dataset.o] }); };
    }),
    cek_kesehatan_skrip: () => { const k = kunciHalamanSIPGN(); let banding = null; try { if (k) banding = bandingkanHalaman(k, sidikJariHalaman()); } catch (e) {} return { versiSkrip: CURRENT_VERSION, halamanSIPGN: k || 'bukan halaman form yang dikenali', tampilanBerubah: banding ? banding.skor < 0.6 : false, kemiripanDenganAcuan: banding ? Math.round(banding.skor * 100) + '%' : 'belum ada acuan', fieldHilang: banding ? banding.hilang : [], fieldBaru: banding ? banding.baru : [] }; }
  };

  const AGEN_MEM_KEY = 'ms_ai_memori_v1';
  function agenMemMuat() { try { const a = JSON.parse(localStorage.getItem(AGEN_MEM_KEY) || '[]'); return Array.isArray(a) ? a.map(String).slice(0, 30) : []; } catch (e) { return []; } }
  function agenMemSimpan(a) { try { localStorage.setItem(AGEN_MEM_KEY, JSON.stringify(a.slice(0, 30))); } catch (e) {} }
  const AGEN_PROPOSAL = {
    usulkan_rapikan_data: async () => {
      const kapital = (t) => String(t || '').replace(/\s+/g, ' ').trim().split(' ').map((w) => (/^(SD|SMP|SMA|SMK|MI|MTS|MA|TK|PAUD|KB|SDN|SMPN|SMAN|SMKN|SDIT|SMPIT|MIN|MTSN|MAN|RA|RW|RT|\d+)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(' ');
      const rencana = [];
      dataPenugasan.forEach((d, i) => { const p = {};
        const nm = kapital(d.sekolah); if (nm && nm !== d.sekolah) p.sekolah = nm;
        const pl = String(d.platNomor || '').toUpperCase().replace(/\s+/g, ' ').trim(); if (pl !== (d.platNomor || '')) p.platNomor = pl;
        const kr = String(d.namaKurir || '').replace(/\s+/g, ' ').trim(); if (kr !== (d.namaKurir || '')) p.namaKurir = kr;
        AGEN_FIELD_JAM.forEach((f) => { if (d[f]) { const j = agenJamValid(d[f]); if (j && j !== d[f]) p[f] = j; } });
        if (Object.keys(p).length) rencana.push({ i, p }); });
      if (!rencana.length) return { info: 'Data sudah rapi, tidak ada yang perlu diubah.' };
      const ok = await agenMintaPersetujuan(`Rapikan data (${rencana.length} KPM)`, rencana.slice(0, 14).map((x) => `<b>${escapeHtml(dataPenugasan[x.i].sekolah)}</b>: ` + Object.entries(x.p).map(([f, v]) => `${escapeHtml(AGEN_FIELD_LABEL[f] || f)} “${escapeHtml(String(dataPenugasan[x.i][f]))}” → “${escapeHtml(String(v))}”`).join(', ')).concat(rencana.length > 14 ? [`…dan ${rencana.length - 14} KPM lain`] : []));
      if (!ok) return { status: 'ditolak_pengguna' };
      rencana.forEach((x) => Object.assign(dataPenugasan[x.i], x.p)); simpanData(dataPenugasan); renderPanel(); catatAktivitas(`AI merapikan ${rencana.length} KPM`, 'success');
      return { status: 'disetujui_dan_diterapkan', kpmDirapikan: rencana.length };
    },
    usulkan_buat_tiket: async (a) => {
      const judul = String(a.judul || '').slice(0, 120), pesan = String(a.pesan || '').slice(0, 3000);
      if (judul.length < 4 || pesan.length < 10) return { galat: 'Judul/pesan terlalu pendek.' };
      const ok = await agenMintaPersetujuan('Buka formulir tiket bantuan', [`<b>${escapeHtml(judul)}</b>`, escapeHtml(pesan.slice(0, 300)), 'Anda masih bisa mengedit sebelum mengirim.']);
      if (!ok) return { status: 'ditolak_pengguna' };
      setTimeout(() => tampilkanModalTiket({ judul, pesan }), 50);
      return { status: 'formulir_dibuka', catatan: 'Pengguna meninjau dan menekan Kirim sendiri.' };
    },
    usulkan_batalkan_terakhir: async () => {
      if (!_undoStack.length) return { info: 'Tidak ada perubahan yang bisa dibatalkan.' };
      const ok = await agenMintaPersetujuan('Batalkan perubahan data terakhir', [`${_undoStack.length} langkah tersedia; satu langkah terakhir akan dikembalikan.`]);
      if (!ok) return { status: 'ditolak_pengguna' };
      undoRedoData('undo'); return { status: 'disetujui_dan_diterapkan' };
    },
    usulkan_isi_form: async (a) => {
      const daftar = Array.isArray(a.isian) ? a.isian.slice(0, 25) : [];
      if (!daftar.length) return { galat: 'Daftar isian kosong.' };
      const kolom = agenKolomForm(), jamOk = AGEN_JAM_TERSIMPAN(), rencana = [], tolak = [];
      for (const it of daftar) {
        const lb = String((it && it.label) || '').toLowerCase().trim(), nilai = String((it && it.nilai) || '').slice(0, 120);
        if (!lb) continue;
        if (AGEN_FORM_TERLARANG.test(lb)) { tolak.push(`${it.label}: kolom ini tidak boleh diisi AI`); continue; }
        const c = kolom.find((x) => x.label.toLowerCase() === lb) || kolom.find((x) => x.label.toLowerCase().includes(lb) || lb.includes(x.label.toLowerCase()));
        if (!c) { tolak.push(`${it.label}: kolom tidak ditemukan`); continue; }
        if (c.tipe === 'time' || /jam|waktu|pukul|tanggal/i.test(c.label)) {
          const j = agenJamValid(nilai);
          if (!j || !jamOk.has(j)) { tolak.push(`${c.label}: nilai waktu hanya boleh dari data jam KPM yang tersimpan`); continue; }
        }
        rencana.push({ c, nilai });
      }
      if (!rencana.length) return { galat: 'Tidak ada isian yang valid.', ditolak: tolak };
      const ok = await agenMintaPersetujuan(`Isi ${rencana.length} kolom form (tombol Simpan tetap Anda yang tekan)`, rencana.map((x) => `<b>${escapeHtml(x.c.label)}</b>: ${escapeHtml(x.c.nilai || '—')} → <b>${escapeHtml(x.nilai)}</b>`));
      if (!ok) return { status: 'ditolak_pengguna' };
      let n = 0; rencana.forEach((x) => { if (agenSetNilai(x.c.el, x.nilai)) n++; });
      catatAktivitas(`AI mengisi ${n} kolom form (disetujui pengguna)`, 'success');
      return { status: 'disetujui_dan_diterapkan', terisi: n, ditolak: tolak, catatan: 'Simpan dan unggah foto dilakukan pengguna sendiri.' };
    },
    usulkan_ubah_kpm: async (a) => {
      const i = agenCariIndex(a.sekolah); if (i < 0) return { galat: i === -2 ? 'Nama ambigu, sebutkan lebih lengkap.' : 'KPM tidak ditemukan.' };
      const d = dataPenugasan[i], per = a.perubahan && typeof a.perubahan === 'object' ? a.perubahan : {}, ubah = {}, tolak = [];
      for (const [k, v] of Object.entries(per)) {
        if (AGEN_FIELD_JAM.includes(k)) { const j = v === '' ? '' : agenJamValid(v); if (j === null) tolak.push(`${k}: "${v}" bukan jam valid HH:MM`); else ubah[k] = j; }
        else if (AGEN_FIELD_ANGKA.includes(k)) { const n = String(v).trim(); if (n !== '' && !(/^\d{1,5}$/.test(n))) tolak.push(`${k}: harus angka bulat`); else ubah[k] = n; }
        else if (AGEN_FIELD_TEKS.includes(k)) ubah[k] = String(v).slice(0, 80);
        else tolak.push(`${k}: bidang tidak diizinkan`);
      }
      if (!Object.keys(ubah).length) return { galat: 'Tidak ada perubahan valid.', ditolakValidasi: tolak };
      const ok = await agenMintaPersetujuan(`Ubah ${d.sekolah}`, Object.entries(ubah).map(([k, v]) => `<b>${escapeHtml(AGEN_FIELD_LABEL[k] || k)}</b>: ${escapeHtml(String(d[k] ?? '') || '–')} → <b>${escapeHtml(String(v) || '–')}</b>`));
      if (!ok) return { status: 'ditolak_pengguna' };
      Object.assign(d, ubah); simpanData(dataPenugasan); renderPanel(); catatAktivitas(`AI mengubah ${d.sekolah}: ${Object.keys(ubah).join(', ')}`, 'success');
      return { status: 'disetujui_dan_diterapkan', diubah: Object.keys(ubah), ditolakValidasi: tolak };
    },
    usulkan_libur: async (a) => {
      const i = agenCariIndex(a.sekolah); if (i < 0) return { galat: i === -2 ? 'Nama ambigu.' : 'KPM tidak ditemukan.' };
      const dr = a.dari ? agenTanggalValid(a.dari) : '', sp = a.sampai ? agenTanggalValid(a.sampai) : '';
      if ((a.dari && !dr) || (a.sampai && !sp) || (!!dr !== !!sp)) return { galat: 'Isi dua tanggal valid (YYYY-MM-DD) atau kosongkan keduanya.' };
      if (dr && sp && dr > sp) return { galat: 'Tanggal "dari" harus sebelum "sampai".' };
      const d = dataPenugasan[i];
      const ok = await agenMintaPersetujuan(`Libur ${d.sekolah}`, [dr ? `Libur <b>${dr}</b> s/d <b>${sp}</b> (tidak masuk daftar KPM aktif)` : 'Hapus rentang libur']);
      if (!ok) return { status: 'ditolak_pengguna' };
      d.liburDari = dr; d.liburSampai = sp; simpanData(dataPenugasan); renderPanel(); catatAktivitas(`AI mengatur libur ${d.sekolah}`, 'success');
      return { status: 'disetujui_dan_diterapkan' };
    },
    usulkan_geser_jam: async (a) => {
      const m = Math.round(Number(a.menit)); if (!m || Math.abs(m) > 180) return { galat: 'Menit harus bukan 0 dan antara -180..180.' };
      let target = [];
      if (Array.isArray(a.sekolah) && a.sekolah.length) { for (const s of a.sekolah) { const i = agenCariIndex(s); if (i >= 0) target.push(i); } }
      else if (a.kurir) target = dataPenugasan.map((d, i) => i).filter((i) => normNamaKPM(dataPenugasan[i].namaKurir).includes(normNamaKPM(a.kurir)));
      else return { galat: 'Sebutkan kurir atau daftar sekolah.' };
      target = [...new Set(target)].filter((i) => !sedangLibur(dataPenugasan[i]));
      if (!target.length) return { galat: 'Tidak ada KPM yang cocok.' };
      const F = ['jamKeberangkatan', 'jamTibaTujuan', 'jamJadwalPengambilan', 'jamOmprengKembaliSPPG'];
      const rencana = target.map((i) => { const d = dataPenugasan[i], p = {}; F.forEach((f) => { const j = agenJamValid(d[f]); if (j) { const n = jamKeMenit(j) + m; if (n >= 0 && n < 1440) p[f] = menitKeJam(n); } }); return { i, p }; }).filter((x) => Object.keys(x.p).length);
      if (!rencana.length) return { galat: 'Tidak ada jam yang bisa digeser.' };
      const ok = await agenMintaPersetujuan(`Geser jam ${m > 0 ? '+' : ''}${m} menit (${rencana.length} KPM)`, rencana.slice(0, 12).map((x) => `<b>${escapeHtml(dataPenugasan[x.i].sekolah)}</b>: ` + Object.entries(x.p).map(([f, v]) => `${escapeHtml(AGEN_FIELD_LABEL[f])} ${escapeHtml(dataPenugasan[x.i][f])}→${v}`).join(', ')).concat(rencana.length > 12 ? [`…dan ${rencana.length - 12} KPM lain`] : []));
      if (!ok) return { status: 'ditolak_pengguna' };
      rencana.forEach((x) => Object.assign(dataPenugasan[x.i], x.p)); simpanData(dataPenugasan); renderPanel(); catatAktivitas(`AI menggeser jam ${m}m untuk ${rencana.length} KPM`, 'success');
      return { status: 'disetujui_dan_diterapkan', kpmDiubah: rencana.length };
    },
    usulkan_tambah_dari_wa: async (a) => {
      let baru = [];
      if (a.teks) baru = aiParseTeksWhatsAppLokal(String(a.teks).slice(0, 8000));
      else if (Array.isArray(a.daftar)) baru = a.daftar.slice(0, 60).filter((x) => x && x.sekolah).map((x) => { const rit = String(x.ritase || '1'), bw = agenJamValid(x.batasWaktu) || '10:00'; return { sekolah: String(x.sekolah).slice(0, 80), ritase: rit, batasWaktu: bw, porsiBesar: String(parseInt(x.porsiBesar, 10) || 0), porsiKecil: String(parseInt(x.porsiKecil, 10) || 0), porsiBalita: '', porsiIbuMenyusui: '', porsiIbuHamil: '', namaKurir: String(x.namaKurir || '').slice(0, 60), platNomor: String(x.platNomor || '').slice(0, 20), omprengKembaliAktual: '', omprengDicuciAktual: '', catatanSelisih: '', terpakai: false, statusProses: 'belum', ...aiGenerateJadwalCerdas({ batasWaktu: bw, ritase: rit }) }; });
      if (!baru.length) return { galat: 'Tidak ada KPM yang bisa dibaca dari data itu.' };
      const dup = baru.filter((b) => dataPenugasan.some((d) => normNamaKPM(d.sekolah) === normNamaKPM(b.sekolah))).map((b) => b.sekolah);
      const ok = await agenMintaPersetujuan(`Tambah ${baru.length} KPM baru`, baru.slice(0, 15).map((b) => `<b>${escapeHtml(b.sekolah)}</b> · ${Number(b.porsiBesar || 0) + Number(b.porsiKecil || 0)} porsi${b.namaKurir ? ' · ' + escapeHtml(b.namaKurir) : ''}${dup.includes(b.sekolah) ? ' <span style="color:var(--ms-amber)">(nama sudah ada)</span>' : ''}`).concat(baru.length > 15 ? [`…dan ${baru.length - 15} lainnya`] : []));
      if (!ok) return { status: 'ditolak_pengguna' };
      baru.forEach((p) => tambahPresetArmadaJikaBaru(p.namaKurir, p.platNomor));
      dataPenugasan = [...dataPenugasan, ...baru]; if (indexTerpilih === -1) indexTerpilih = 0; simpanData(dataPenugasan); renderPanel(); catatAktivitas(`AI menambahkan ${baru.length} KPM`, 'success');
      return { status: 'disetujui_dan_diterapkan', ditambahkan: baru.length, namaSudahAda: dup };
    }
  };

  function agenPostJson(url, payload, timeout) {
    return new Promise((resolve) => {
      const token = dapatkanAuthToken();
      if (!token) return resolve(null);
      msXhr({ method: 'POST', url, timeout: timeout || 25000, headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, data: JSON.stringify(payload),
        onload: (r) => { try { const j = JSON.parse(r.responseText); resolve(r.status === 200 && j && j.success !== false ? j : null); } catch (e) { resolve(null); } },
        onerror: () => resolve(null), ontimeout: () => resolve(null) });
    });
  }
  let agenMemTersinkron = false;
  async function agenMemSinkron(dorong) {
    try {
      const lokal = agenMemMuat();
      if (!agenMemTersinkron) {
        const r = await agenPostJson(getAuthApiUrl(), { action: 'ai_memory_get' });
        agenMemTersinkron = true;
        if (r && Array.isArray(r.items)) { const gab = [...new Set([...r.items.map(String), ...lokal])].slice(-30); agenMemSimpan(gab); if (gab.length !== r.items.length) await agenPostJson(getAuthApiUrl(), { action: 'ai_memory_set', items: gab }); return; }
      }
      if (dorong) await agenPostJson(getAuthApiUrl(), { action: 'ai_memory_set', items: agenMemMuat() });
    } catch (e) { /* offline: memori lokal tetap dipakai */ }
  }
  async function agenKirimFeedback(rating, tanya, jawab) {
    return agenPostJson(getAuthApiUrl(), { action: 'ai_feedback', rating, scope: 'userscript', question: String(tanya || '').slice(0, 300), answer: String(jawab || '').slice(0, 600) });
  }
  async function agenPadatkanRiwayat() {
    if (aiAgenContents.length < 22) return;
    let k = aiAgenContents.length - 8;
    while (k < aiAgenContents.length && !(aiAgenContents[k].role === 'user' && aiAgenContents[k].parts[0] && aiAgenContents[k].parts[0].text)) k++;
    if (k >= aiAgenContents.length - 1 || k < 4) return;
    const r = await agenPostJson(getAiApiUrl(), { mode: 'summarize', scope: 'userscript', contents: aiAgenContents.slice(0, k) }, 20000);
    if (r && r.summary) aiAgenContents = [{ role: 'user', parts: [{ text: '[Ringkasan percakapan sebelumnya] ' + r.summary }] }, { role: 'model', parts: [{ text: 'Baik, aku ingat ringkasan itu.' }] }, ...aiAgenContents.slice(k)];
  }

  function agenPanggilServer(contents, konteks) {
    return new Promise((resolve) => {
      const token = dapatkanAuthToken();
      if (!token) return resolve({ galat: 'login', pesan: '⚠️ Sesi login MindHUB tidak ditemukan. Buka tab **⚙️ Sistem → Logout** lalu login ulang.' });
      msXhr({
        method: 'POST', url: getAiApiUrl(), timeout: 40000,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        data: JSON.stringify({ mode: 'agent', scope: 'userscript', contents: contents.map((c, i) => ({ role: c.role, parts: c.parts.map((p) => (p.inlineData && i < contents.length - 1 ? { text: '[gambar sebelumnya]' } : (p.functionResponse && i < contents.length - 6 ? { functionResponse: { name: p.functionResponse.name, response: { dipadatkan: true } } } : p))) })), tools: AGEN_TOOLS_DECL, context: konteks }),
        onload: (res) => {
          let j = null; try { j = JSON.parse(res.responseText); } catch (e) {}
          if (res.status === 200 && j && j.success) return resolve({ ok: true, j });
          resolve({ galat: res.status, pesan: `❌ **Gagal memproses (HTTP ${res.status}):** ${(j && (j.error || j.message)) || 'Respon server tidak dikenali.'}` });
        },
        onerror: () => resolve({ galat: 'net', pesan: '❌ **Gagal terhubung ke server Mindspace AI.** Periksa koneksi lalu coba lagi.' }),
        ontimeout: () => resolve({ galat: 'timeout', pesan: '⏳ **Waktu tunggu habis.** Coba lagi sebentar.' })
      });
    });
  }

  async function tanyaAgenAI(pertanyaan, gambar) {
    await agenMemSinkron(false);
    await agenPadatkanRiwayat();
    const kpmAktif = indexTerpilih >= 0 ? dataPenugasan[indexTerpilih] : null;
    const konteks = { versi: CURRENT_VERSION, halaman: location.pathname, sppg: dapatkanNamaSPPG(), totalKpm: dataPenugasan.length, kpmAktif: kpmAktif ? kpmAktif.sekolah : null, memori: agenMemMuat() };
    const partsUser = [{ text: String(pertanyaan).slice(0, 2000) }];
    (gambar || []).slice(0, 2).forEach((g) => partsUser.push({ inlineData: { mimeType: g.mimeType, data: g.data } }));
    aiAgenContents.push({ role: 'user', parts: partsUser });
    let balasanAkhir = '';
    const alatDipakai = [];
    for (let putaran = 0; putaran < 8; putaran++) {
      const r = await agenPanggilServer(aiAgenContents, konteks);
      if (!r.ok) {
        aiAgenContents.pop();
        if (r.galat === 404 || r.galat === 400) { catatAktivitas('Mode agen tidak tersedia, memakai AI klasik', 'warning'); return await tanyaMindspaceAI(pertanyaan); }
        return r.pesan;
      }
      if (r.j.usage && typeof r.j.usage === 'object') aiKuotaHariIni = r.j.usage;
      const parts = Array.isArray(r.j.parts) ? r.j.parts : [];
      const calls = parts.filter((p) => p.functionCall);
      if (parts.length) aiAgenContents.push({ role: 'model', parts });
      if (!calls.length) { balasanAkhir = r.j.reply || ''; break; }
      const hasil = [];
      for (const p of calls) {
        const nama = p.functionCall.name, args = p.functionCall.args || {};
        alatDipakai.push(nama);
        let out;
        try {
          if (AGEN_IMPL[nama]) out = await AGEN_IMPL[nama](args);
          else if (AGEN_PROPOSAL[nama]) out = await AGEN_PROPOSAL[nama](args);
          else out = { galat: 'Alat tidak dikenal.' };
        } catch (e) { out = { galat: 'Alat gagal: ' + (e && e.message || e) }; }
        hasil.push({ functionResponse: { name: nama, response: out } });
      }
      aiAgenContents.push({ role: 'user', parts: hasil });
      if (putaran === 7) balasanAkhir = 'Aku sudah memeriksa beberapa hal tetapi belum menemukan jawaban final. Coba persempit pertanyaannya ya.';
    }
    if (aiAgenContents.length > 24) { aiAgenContents = aiAgenContents.slice(-16); while (aiAgenContents.length && !(aiAgenContents[0].role === 'user' && aiAgenContents[0].parts[0] && aiAgenContents[0].parts[0].text)) aiAgenContents.shift(); }
    let akhir = balasanAkhir || 'Selesai.';
    try { if (localStorage.getItem('ms_ai_pakar') === '1' && alatDipakai.length) akhir += '\n\n🔧 Alat dipakai: ' + [...new Set(alatDipakai)].join(', '); } catch (e) { /* abaikan */ }
    return akhir;
  }

  /* ============================================================================
   * 7. MODAL DIALOGS (LOGIN, WELCOME, STATUS, KPM EDITOR, COMMAND PALETTE)
   * ============================================================================ */
  function buatOverlayModal(idModal) {
    pasangDesignSystemCSS();
    const lama = document.getElementById(idModal);
    if (lama) lama.remove();

    const overlay = document.createElement('div');
    const disegarkan = Boolean(lama);
    overlay.id = idModal;
    overlay.className = `ms-ui-root ms-modal-backdrop${disegarkan ? ' ms-noanim' : ''}`;
    overlay.style.cssText = `
      position: fixed; inset: 0; background: rgba(24,26,56,0.5);
      backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
      z-index: ${dapatkanTopZIndex()}; display: flex; align-items: center; justify-content: center;
    `;
    return overlay;
  }

  let aiKuotaHariIni = null; /* {hari_ini, batas} dari server, diperbarui tiap balasan AI */
  function tampilkanCommandPalette() {
    const existing = document.getElementById('sipgn-command-palette');
    if (existing) { existing.remove(); return; }

    const overlay = buatOverlayModal('sipgn-command-palette');
    const commands = [
      { ikon: '⚡', judul: 'Isi Otomatis Penugasan Baru', sub: 'Jalankan pengisian form KPM aktif sekarang', aksi: () => { if (indexTerpilih >= 0) isiPenugasan(indexTerpilih); } },
      { ikon: '🍱', judul: 'Isi Porsi Semua KPM (Step 2)', sub: 'Isi otomatis porsi tiap KPM di halaman Tambah Penugasan Produksi langkah 2', aksi: () => isiPorsiMasalStep2() },
      { ikon: '🤖', judul: 'Auto-Sequence Semua Aksi Halaman Ini', sub: 'Deteksi & isi seluruh field waktu/ompreng aktif', aksi: () => jalankanAutoSequenceHalaman() },
      { ikon: '✨', judul: 'AI Optimasi Jadwal Semua KPM', sub: 'Susun ulang seluruh jam agar bebas konflik Pre-Flight', aksi: () => aiOptimasiSemuaJadwalKPM() },
      { ikon: '💬', judul: 'AI Parser Jadwal WhatsApp', sub: 'Tempel teks broadcast WA untuk ekstrak KPM otomatis', aksi: () => tampilkanModalAiWaParser() },
      { ikon: '🧠', judul: 'Buka Tab AI Support & Smart Engine', sub: 'Konsultasi diagnosa error & asisten operasional AI', aksi: () => { activeTab = 'ai'; renderPanel(); } },
      { ikon: '➕', judul: 'Tambah Data KPM Baru', sub: 'Buka editor formulir KPM lengkap', aksi: () => tampilkanModalFormKPM(null, null) },
      { ikon: '⏭️', judul: 'Lompat ke KPM Belum Diproses Berikutnya', sub: 'Pilih otomatis antrean KPM dengan status Belum', aksi: () => pilihKPMBelumBerikutnya(true) },
      { ikon: '🔄', judul: 'Cek Pembaruan Versi Skrip (In-App Update)', sub: `Versi terpasang saat ini: v${CURRENT_VERSION}`, aksi: () => {
        cekUpdateAplikasiInApp().then((rel) => {
          if (rel) tampilkanModalDetailUpdate();
          else tampilkanToast(`Anda sudah menggunakan versi terbaru (v${CURRENT_VERSION}).`, 'success');
        });
      }},
      { ikon: '📥', judul: 'Export Daftar KPM ke CSV', sub: 'Unduh seluruh jadwal & porsi KPM ke spreadsheet CSV', aksi: () => exportCSVData() },
      { ikon: '☁️', judul: 'Backup Data ke Cloud & Lokal', sub: 'Sinkronisasi terenkripsi database KPM sekarang', aksi: () => downloadBackupData() },
      { ikon: '📜', judul: 'Lihat Log Aktivitas Otomatisasi', sub: 'Riwayat eksekusi pengisian formulir sesi ini', aksi: () => tampilkanModalActivityLog() },
      { ikon: '🪫', judul: 'Kuota AI Hari Ini', sub: aiKuotaHariIni ? `Terpakai ${aiKuotaHariIni.hari_ini} dari ${aiKuotaHariIni.batas} permintaan` : 'Belum ada permintaan AI pada sesi ini — kuota tampil setelah memakai AI', aksi: () => tampilkanToast(aiKuotaHariIni ? `Kuota AI: ${aiKuotaHariIni.batas - aiKuotaHariIni.hari_ini} permintaan tersisa hari ini.` : 'Gunakan AI sekali untuk melihat sisa kuota.', 'info') },
      { ikon: '🎯', judul: 'Reset Posisi Panel Melayang', sub: 'Kembalikan panel ke pojok kanan atas', aksi: () => { resetPosisiPanel(); renderPanel(); tampilkanToast('Posisi panel dikembalikan ke default.', 'info'); } }
    ];

    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box" style="width: 490px; max-width: 94vw; border-radius: 22px; overflow: hidden; padding: 14px;">
        <div style="display:flex; align-items:center; gap:10px; padding: 4px 8px 12px; border-bottom: 1px solid var(--ms-border);">
          <span style="font-size:16px;">⌘</span>
          <input id="ms-cmd-input" class="ms-input" placeholder="Ketik perintah cepat, fitur AI, atau nama KPM..." style="border:none; background:transparent; padding:4px; font-size:13.5px; box-shadow:none;" />
          <span class="ms-kbd">ESC</span>
        </div>
        <div id="ms-cmd-list" class="ms-scroll" style="max-height: 320px; overflow-y: auto; margin-top: 10px; display: flex; flex-direction: column; gap: 5px;"></div>
      </div>
    `;
    bantuAppendKeBody(overlay);

    const inputEl = document.getElementById('ms-cmd-input');
    const listEl = document.getElementById('ms-cmd-list');

    const renderCmdItems = (filter = '') => {
      const q = filter.toLowerCase();
      listEl.innerHTML = '';

      const kpmItems = dataPenugasan
        .map((k, idx) => ({
          ikon: '🏫',
          judul: `Pilih KPM: ${k.sekolah}`,
          sub: `${hitungTotalPorsi(k)} porsi • Kurir: ${k.namaKurir || '-'}`,
          aksi: () => { indexTerpilih = idx; activeTab = 'aksi'; renderPanel(); tampilkanToast(`KPM aktif: ${escapeHtml(k.sekolah)}`, 'info'); }
        }))
        .filter((c) => !q || c.judul.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q));

      const matchedCmds = commands.filter((c) => !q || c.judul.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q));
      const all = [...matchedCmds, ...kpmItems];

      if (all.length === 0) {
        listEl.innerHTML = `<div style="padding:20px; text-align:center; font-size:12px; color:var(--ms-text-muted);">Perintah tidak ditemukan.</div>`;
        return;
      }

      all.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'ms-bento';
        row.style.cssText = 'padding: 10px 12px; cursor: pointer; display: flex; align-items: center; gap: 10px;';
        row.innerHTML = `
          <div style="width:32px; height:32px; border-radius:10px; background:color-mix(in srgb, var(--ms-cyan) 14%, transparent); display:flex; align-items:center; justify-content:center; font-size:15px; flex-shrink:0;">${item.ikon}</div>
          <div style="overflow:hidden;">
            <div style="font-size:12.5px; font-weight:700; color:var(--ms-text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(item.judul)}</div>
            <div style="font-size:10.5px; color:var(--ms-text-muted);">${escapeHtml(item.sub)}</div>
          </div>
        `;
        row.onmouseenter = () => { row.style.background = 'color-mix(in srgb, var(--ms-cyan) 14%, transparent)'; row.style.borderColor = 'color-mix(in srgb, var(--ms-cyan) 45%, transparent)'; };
        row.onmouseleave = () => { row.style.background = 'var(--ms-bg-bento)'; row.style.borderColor = 'var(--ms-border)'; };
        row.onclick = () => { overlay.remove(); item.aksi(); };
        listEl.appendChild(row);
      });
    };

    renderCmdItems();
    inputEl.focus();
    inputEl.oninput = (e) => renderCmdItems(e.target.value);
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
  }

  function tampilkanModalActivityLog() {
    const overlay = buatOverlayModal('sipgn-activity-log-modal');
    const logRows = activityLogs.length === 0
      ? `<div style="padding:24px; text-align:center; font-size:12px; color:var(--ms-text-muted);">Belum ada aktivitas tercatat pada sesi ini.</div>`
      : activityLogs.map((l) => `
          <div class="ms-bento" style="padding:9px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span style="font-size:11.5px; color:var(--ms-text-main);">${escapeHtml(l.teks)}</span>
            <span style="font-size:10px; font-family:var(--ms-font-mono); color:var(--ms-cyan); flex-shrink:0;">${l.waktu}</span>
          </div>
        `).join('');

    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box" style="width: 440px; max-width: 92vw; border-radius: 22px; padding: 20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div>
            <h3 style="margin:0; font-size:15px; font-weight:800;">📜 Telemetry Activity Log</h3>
            <div style="font-size:11px; color:var(--ms-text-muted);">Riwayat eksekusi otomatisasi & AI real-time</div>
          </div>
          <button id="ms-close-log-modal" class="ms-btn ms-btn-ghost" style="width:28px; height:28px; padding:0; border-radius:50%;">✕</button>
        </div>
        <div class="ms-scroll" style="max-height:280px; overflow-y:auto; display:flex; flex-direction:column; gap:6px;">
          ${logRows}
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);
    document.getElementById('ms-close-log-modal').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
  }

  function tampilkanModalLoginMindHUB(onLoginSukses) {
    const overlay = buatOverlayModal('sipgn-auth-login-modal');
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding: 28px 24px; border-radius: 24px; width: 390px; max-width: 92vw; text-align: center;">
        ${htmlLangkah(0)}
        <div style="width: 58px; height: 58px; margin: 0 auto 14px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--ms-cyan) 22%, transparent), color-mix(in srgb, var(--ms-violet) 25%, transparent)); border: 1px solid color-mix(in srgb, var(--ms-cyan) 45%, transparent); display: flex; align-items: center; justify-content: center; font-size: 26px;">🔐</div>
        <h3 style="margin: 0 0 4px; font-size: 18px; font-weight: 800;">MindHUB Vault Auth</h3>
        <p style="margin: 0 0 18px; font-size: 12px; color: var(--ms-text-muted); line-height: 1.5;">Masuk dengan akun MindHUB Anda untuk membuka workspace terenkripsi.</p>

        <div style="text-align: left; margin-bottom: 12px;">
          <label style="display: block; font-size: 10px; font-weight: 700; color: var(--ms-text-sub); margin-bottom: 5px; text-transform: uppercase;">Username</label>
          <input type="text" id="sipgn-login-username" class="ms-input" autocomplete="username" placeholder="username" />
        </div>

        <div style="text-align: left; margin-bottom: 12px;">
          <label style="display: block; font-size: 10px; font-weight: 700; color: var(--ms-text-sub); margin-bottom: 5px; text-transform: uppercase;">Password</label>
          <input type="password" id="sipgn-login-password" class="ms-input" autocomplete="current-password" placeholder="••••••••" />
          <button type="button" id="ms-lihat-pass" class="ms-btn" style="margin-top:6px; padding:5px 10px; font-size:10.5px;">Lihat password</button>
        </div>

        <div id="sipgn-login-feedback" style="font-size: 11px; color: var(--ms-rose); min-height: 16px; margin-bottom: 12px; text-align: left; font-weight: 600;"></div>

        <button id="sipgn-btn-submit-login" class="ms-btn ms-btn-aurora" style="width: 100%; padding: 12px; font-size: 13px;">🔑 Login Akun</button>

        <div style="margin-top: 14px; font-size: 11px; color: var(--ms-text-muted);">
          Belum punya akun? <a href="https://www.minduniverse.id/user" target="_blank" rel="noopener noreferrer" style="color: var(--ms-cyan); font-weight: 700; text-decoration: none;">Daftar di MindHUB →</a>
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);
    overlay.querySelector('#ms-lihat-pass').onclick = (e) => {
      const el = overlay.querySelector('#sipgn-login-password');
      el.type = el.type === 'password' ? 'text' : 'password';
      e.currentTarget.textContent = el.type === 'password' ? 'Lihat password' : 'Sembunyikan password';
    };

    const inputUser = document.getElementById('sipgn-login-username');
    const inputPass = document.getElementById('sipgn-login-password');
    const feedbackEl = document.getElementById('sipgn-login-feedback');
    const btnSubmit = document.getElementById('sipgn-btn-submit-login');
    inputUser.focus();

    const prosesLogin = async () => {
      const userVal = inputUser.value.trim();
      const passVal = inputPass.value;
      if (!userVal || !passVal) {
        feedbackEl.textContent = 'Username dan password wajib diisi.';
        return;
      }
      btnSubmit.disabled = true;
      btnSubmit.textContent = '⏳ Memverifikasi akun...';
      feedbackEl.textContent = '';
      try {
        const resAuth = await loginMindHUB(userVal, passVal);
        if (resAuth.success) {
          feedbackEl.style.color = 'var(--ms-emerald)';
          feedbackEl.textContent = 'Login berhasil! Memuat workspace...';
          catatAktivitas(`Login berhasil sebagai @${userVal}`, 'success');
          setTimeout(() => { overlay.remove(); if (onLoginSukses) onLoginSukses(); }, 350);
        } else {
          feedbackEl.style.color = 'var(--ms-rose)';
          feedbackEl.textContent = resAuth.error;
          btnSubmit.disabled = false;
          btnSubmit.textContent = '🔑 Login Akun';
        }
      } catch (err) {
        feedbackEl.style.color = 'var(--ms-rose)';
        feedbackEl.textContent = typeof err === 'string' ? err : 'Terjadi kesalahan koneksi.';
        btnSubmit.disabled = false;
        btnSubmit.textContent = '🔑 Login Akun';
      }
    };

    btnSubmit.onclick = prosesLogin;
    inputPass.onkeydown = (e) => { if (e.key === 'Enter') prosesLogin(); };
    inputUser.onkeydown = (e) => { if (e.key === 'Enter') inputPass.focus(); };
  }

  function tampilkanLoadingScreen(onLanjutkan) {
    const overlay = buatOverlayModal('sipgn-splash-loading');
    const namaSppgLama = dapatkanNamaSPPG();
    const devId = dapatkanDeviceID();
    const authUser = dapatkanAuthUser();
    const totalKpm = Array.isArray(dataPenugasan) ? kpmAktifList().length : 0;
    const totalPorsi = Array.isArray(dataPenugasan)
      ? kpmAktifList().reduce((acc, item) => acc + hitungTotalPorsi(item), 0)
      : 0;
    const sapaan = namaSppgLama ? `Halo, ${namaSppgLama} 👋` : 'Selamat Datang di Workspace Otomatisasi';

    overlay.innerHTML = `
      <style>
        .ms-splash-card {
          padding: 28px 30px;
          border-radius: 28px;
          width: 560px;
          max-width: 94vw;
          max-height: 92vh;
          overflow-y: auto;
          text-align: left;
          box-shadow: 0 36px 90px rgba(0,0,0,0.88), inset 0 1px 0 rgba(255,255,255,0.22);
        }
        .ms-splash-hero {
          display: flex;
          align-items: center;
          gap: 18px;
          margin-bottom: 18px;
        }
        .ms-splash-avatar-wrap {
          position: relative;
          width: 72px;
          height: 72px;
          aspect-ratio: 1 / 1;
          flex-shrink: 0;
        }
        .ms-splash-avatar-inner {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: linear-gradient(135deg, color-mix(in srgb, var(--ms-cyan) 18%, transparent), color-mix(in srgb, var(--ms-violet) 20%, transparent));
          border: 1.5px solid color-mix(in srgb, var(--ms-cyan) 38%, transparent);
          padding: 7px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          box-shadow: 0 10px 26px color-mix(in srgb, var(--ms-cyan) 22%, transparent);
        }
        .ms-splash-avatar-inner img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 50%;
        }
        .ms-splash-telemetry {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          margin-bottom: 16px;
        }
        .ms-splash-step-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        @media (max-width: 640px) {
          .ms-splash-card {
            padding: 22px 18px calc(env(safe-area-inset-bottom, 0px) + 22px) !important;
          }
          .ms-splash-hero {
            flex-direction: column;
            text-align: center;
            gap: 12px;
          }
          .ms-splash-hero-text {
            width: 100%;
          }
          .ms-splash-telemetry {
            grid-template-columns: repeat(2, 1fr);
          }
          .ms-splash-telemetry > div:last-child {
            grid-column: span 2;
          }
          .ms-splash-step-row {
            font-size: 10.5px;
          }
        }
      </style>

      <div class="ms-aurora-shell ms-modal-box ms-scroll ms-splash-card">
        <div style="display:flex; align-items:center; justify-content:space-between; padding-bottom:13px; margin-bottom:16px; border-bottom:1px solid var(--ms-border);">
          <div style="display:flex; align-items:center; gap:8px;">
            <span id="sipgn-splash-live-dot" style="width:8px; height:8px; border-radius:50%; background:var(--ms-cyan); box-shadow:0 0 10px var(--ms-cyan);"></span>
            <span style="font-size:10px; font-weight:800; color:var(--ms-cyan); font-family:var(--ms-font-mono); letter-spacing:0.6px; text-transform:uppercase;">Mindspace AI & Security Boot</span>
          </div>
          <span style="font-size:10px; font-weight:700; color:var(--ms-text-muted); font-family:var(--ms-font-mono); background:var(--ms-soft); padding:3px 9px; border-radius:99px; border:1px solid var(--ms-border);">v${escapeHtml(CURRENT_VERSION)}</span>
        </div>

        <div class="ms-splash-hero">
          <div class="ms-splash-avatar-wrap">
            <div class="ms-splash-avatar-inner">
              <img src="https://raw.githubusercontent.com/yosdniel/yosdniel.github.io/refs/heads/main/assets/favicon512.png" alt="Mindspace Logo" />
            </div>
          </div>
          <div class="ms-splash-hero-text" style="overflow:hidden;">
            <div style="font-size:19.5px; font-weight:800; letter-spacing:-0.3px; background:linear-gradient(135deg, var(--ms-text-main) 20%, #38bdf8 65%, var(--ms-violet) 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; line-height:1.2;">
              SIPGN Autofill POP + AI
            </div>
            <div style="font-size:12.5px; font-weight:600; color:var(--ms-text-main); margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${escapeHtml(sapaan)}
            </div>
            <div style="font-size:10.5px; color:var(--ms-text-muted); margin-top:2px;">
              Smart Schedule & AI Support Suite • <strong style="color:var(--ms-text-muted);">Mindspace Studio</strong>
            </div>
          </div>
        </div>

        <div class="ms-splash-telemetry">
          <div class="ms-bento" style="padding:10px 12px; background:var(--ms-soft);">
            <div style="font-size:9px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase; margin-bottom:3px;">Device ID</div>
            <div style="font-size:11px; font-weight:800; color:var(--ms-amber); font-family:var(--ms-font-mono); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(devId)}</div>
          </div>
          <div class="ms-bento" style="padding:10px 12px; background:var(--ms-soft);">
            <div style="font-size:9px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase; margin-bottom:3px;">Akun MindHUB</div>
            <div style="font-size:11px; font-weight:800; color:var(--ms-text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">@${escapeHtml(authUser?.username || 'Memeriksa...')}</div>
          </div>
          <div class="ms-bento" style="padding:10px 12px; background:var(--ms-soft);">
            <div style="font-size:9px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase; margin-bottom:3px;">Vault Lokal</div>
            <div style="font-size:11px; font-weight:800; color:var(--ms-emerald); font-family:var(--ms-font-mono);">${totalKpm} KPM • ${totalPorsi.toLocaleString('id-ID')} Porsi</div>
          </div>
        </div>

        <div class="ms-bento" style="padding:14px 15px; margin-bottom:16px; background:var(--ms-soft); border-color:color-mix(in srgb, var(--ms-cyan) 24%, transparent);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <span id="sipgn-splash-status" style="font-size:11.5px; font-weight:700; color:var(--ms-text-main); line-height:1.35;">Menginisialisasi Encrypted Vault & AI Engine...</span>
            <span id="sipgn-splash-percent" style="font-size:11.5px; font-weight:800; color:var(--ms-cyan); font-family:var(--ms-font-mono); flex-shrink:0;">15%</span>
          </div>

          <div style="width:100%; height:7px; background:var(--ms-soft); border-radius:99px; overflow:hidden; margin-bottom:13px; border:1px solid var(--ms-soft);">
            <div id="sipgn-splash-bar" style="width:15%; height:100%; background:linear-gradient(90deg, #0ea5e9, #6366f1, #a855f7, #10b981); border-radius:99px; transition:width 0.35s cubic-bezier(0.16, 1, 0.3, 1);"></div>
          </div>

          <div style="display:flex; flex-direction:column; gap:7px; font-size:11px;">
            <div id="ms-step-vault" class="ms-splash-step-row" style="color:var(--ms-cyan);">
              <span>🔐 Menyiapkan Sistem & AI Smart Engine</span>
              <span class="ms-step-badge" style="font-family:var(--ms-font-mono); font-size:9.5px; font-weight:700; flex-shrink:0;">AKTIF</span>
            </div>
            <div id="ms-step-auth" class="ms-splash-step-row" style="color:var(--ms-text-muted);">
              <span>🔑 Memeriksa Akses Akun</span>
              <span class="ms-step-badge" style="font-family:var(--ms-font-mono); font-size:9.5px; font-weight:700; flex-shrink:0;">MENUNGGU</span>
            </div>
            <div id="ms-step-license" class="ms-splash-step-row" style="color:var(--ms-text-muted);">
              <span>🛡️ Mengecek Status Layanan</span>
              <span class="ms-step-badge" style="font-family:var(--ms-font-mono); font-size:9.5px; font-weight:700; flex-shrink:0;">MENUNGGU</span>
            </div>
            <div id="ms-step-workspace" class="ms-splash-step-row" style="color:var(--ms-text-muted);">
              <span>⚡ Memuat Data & Ruang Kerja</span>
              <span class="ms-step-badge" style="font-family:var(--ms-font-mono); font-size:9.5px; font-weight:700; flex-shrink:0;">MENUNGGU</span>
            </div>
          </div>
        </div>

        <div id="sipgn-splash-idle-note" style="text-align:center; font-size:11px; color:var(--ms-text-muted); padding:4px 0;">
          Harap tunggu sebentar, sistem sedang memverifikasi keamanan sesi Anda...
        </div>
        <button id="sipgn-btn-splash-lanjutkan" class="ms-btn ms-btn-aurora" style="display:none; width:100%; padding:13px; font-size:13.5px; border-radius:14px;">
          🚀 Masuk ke Workspace Sekarang
        </button>
        <button id="sipgn-btn-splash-retry" class="ms-btn ms-btn-danger" style="display:none; width:100%; padding:13px; font-size:13.5px; border-radius:14px;">
          🔄 Coba Hubungkan Ulang
        </button>

        <div style="margin-top:15px; padding-top:11px; border-top:1px solid var(--ms-soft); display:flex; justify-content:space-between; align-items:center; font-size:10px; color:var(--ms-text-muted);">
          <span>AES-XOR Vault • Mindspace AI</span>
          <span>Crafted by <strong style="color:var(--ms-text-muted);">Mindspace Studio</strong></span>
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);

    const statusEl = document.getElementById('sipgn-splash-status');
    const percentEl = document.getElementById('sipgn-splash-percent');
    const barEl = document.getElementById('sipgn-splash-bar');
    const idleNoteEl = document.getElementById('sipgn-splash-idle-note');
    const btnLanjut = document.getElementById('sipgn-btn-splash-lanjutkan');
    const btnRetry = document.getElementById('sipgn-btn-splash-retry');
    const liveDot = document.getElementById('sipgn-splash-live-dot');

    const setStepState = (stepId, state) => {
      const row = document.getElementById(stepId);
      if (!row) return;
      const badge = row.querySelector('.ms-step-badge');
      if (state === 'done') {
        row.style.color = 'var(--ms-emerald)';
        if (badge) badge.textContent = '✓ SELESAI';
      } else if (state === 'active') {
        row.style.color = 'var(--ms-cyan)';
        if (badge) badge.textContent = '⏳ PROSES';
      } else if (state === 'error') {
        row.style.color = 'var(--ms-rose)';
        if (badge) badge.textContent = '✕ GAGAL';
      }
    };

    setStepState('ms-step-vault', 'done');

    return {
      updateProgress: (persen, pesan) => {
        if (barEl) barEl.style.width = `${persen}%`;
        if (percentEl) percentEl.textContent = `${persen}%`;
        if (statusEl) statusEl.textContent = pesan;

        if (persen >= 25 && persen < 55) {
          setStepState('ms-step-auth', 'active');
        } else if (persen >= 55 && persen < 90) {
          setStepState('ms-step-auth', 'done');
          setStepState('ms-step-license', 'active');
        } else if (persen >= 90) {
          setStepState('ms-step-auth', 'done');
          setStepState('ms-step-license', 'done');
          setStepState('ms-step-workspace', 'active');
        }
      },
      siapLanjut: () => {
        if (barEl) barEl.style.width = '100%';
        if (percentEl) { percentEl.textContent = '100%'; percentEl.style.color = 'var(--ms-emerald)'; }
        if (statusEl) { statusEl.textContent = 'Seluruh Sistem & AI Terverifikasi Siap Digunakan'; statusEl.style.color = 'var(--ms-emerald)'; }
        if (liveDot) { liveDot.style.background = 'var(--ms-emerald)'; liveDot.style.boxShadow = '0 0 10px var(--ms-emerald)'; }

        setStepState('ms-step-auth', 'done');
        setStepState('ms-step-license', 'done');
        setStepState('ms-step-workspace', 'done');

        if (idleNoteEl) idleNoteEl.style.display = 'none';
        if (btnLanjut) {
          btnLanjut.style.display = 'inline-flex';
          btnLanjut.onclick = () => { overlay.remove(); if (onLanjutkan) onLanjutkan(); };
        }
      },
      tampilkanGagal: (pesanError) => {
        if (barEl) { barEl.style.width = '100%'; barEl.style.background = 'var(--ms-rose)'; }
        if (percentEl) { percentEl.textContent = 'ERR'; percentEl.style.color = 'var(--ms-rose)'; }
        if (statusEl) { statusEl.textContent = pesanError || 'Gagal terhubung ke server'; statusEl.style.color = 'var(--ms-rose)'; }
        if (liveDot) { liveDot.style.background = 'var(--ms-rose)'; liveDot.style.boxShadow = '0 0 10px var(--ms-rose)'; }

        setStepState('ms-step-license', 'error');

        if (idleNoteEl) idleNoteEl.style.display = 'none';
        if (btnRetry) {
          btnRetry.style.display = 'inline-flex';
          btnRetry.onclick = () => { overlay.remove(); inialisasiSistem(); };
        }
      }
    };
  }

  function tampilkanModalWelcomeSPPG(onSelesai) {
    const overlay = buatOverlayModal('sipgn-welcome-sppg-modal');
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box" style="padding: 28px 24px; border-radius: 24px; width: 420px; max-width: 92vw; text-align: center;">
        <div style="width: 56px; height: 56px; margin: 0 auto 14px; border-radius: 16px; background: color-mix(in srgb, var(--ms-cyan) 14%, transparent); border: 1px solid color-mix(in srgb, var(--ms-cyan) 35%, transparent); display: flex; align-items: center; justify-content: center; font-size: 26px;">🏢</div>
        <h3 style="margin: 0 0 6px; font-size: 18px; font-weight: 800;">Registrasi Awal Unit SPPG</h3>
        <p style="margin: 0 0 18px; font-size: 12px; color: var(--ms-text-muted); line-height: 1.5;">Trial gratis 24 jam aktif otomatis. Masukkan nama unit SPPG Anda satu kali (wajib) untuk sinkronisasi otomatis ke profil perangkat & AI Assistant.</p>
        <div style="text-align: left; margin-bottom: 16px;">
          <label style="display: block; font-size: 10px; font-weight: 700; color: var(--ms-text-sub); margin-bottom: 6px; text-transform: uppercase;">Nama SPPG *</label>
          <input type="text" id="sipgn-input-nama-sppg" class="ms-input" placeholder="Contoh: SPPG MEDAN KOTA" maxlength="80" autocomplete="off" />
          <div style="font-size: 10px; color: var(--ms-text-muted); margin-top: 6px;">Format: <b>SPPG &lt;NAMA UNIT&gt;</b> — otomatis huruf kapital.</div>
          <div id="sipgn-sppg-error" style="color: var(--ms-rose); font-size: 11px; margin-top: 6px; display: none;">Nama SPPG wajib diisi.</div>
        </div>
        <button id="sipgn-btn-save-sppg" class="ms-btn ms-btn-aurora" style="width: 100%; padding: 12px; font-size: 13px;">🚀 Simpan & Lanjutkan</button>
      </div>
    `;
    bantuAppendKeBody(overlay);

    const inputSPPG = document.getElementById('sipgn-input-nama-sppg');
    const errText = document.getElementById('sipgn-sppg-error');
    inputSPPG.value = dapatkanNamaSPPG();
    inputSPPG.focus();

    const simpanSPPG = () => {
      const cek = validasiNamaSPPG(inputSPPG.value);
      if (!cek.ok) { errText.textContent = cek.msg; errText.style.display = 'block'; inputSPPG.focus(); return; }
      simpanNamaSPPG(cek.val);
      overlay.remove();
      if (onSelesai) onSelesai();
    };
    inputSPPG.addEventListener('input', () => { errText.style.display = 'none'; });
    inputSPPG.addEventListener('keydown', (e) => { if (e.key === 'Enter') simpanSPPG(); });
    document.getElementById('sipgn-btn-save-sppg').onclick = simpanSPPG;
  }

  function tampilkanModalKonfirmasiModern(judulText, pesanText, onKonfirmasi) {
    const overlay = buatOverlayModal('sipgn-confirm-modal');
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box" style="padding: 24px; border-radius: 22px; width: 345px; max-width: 90vw; text-align: center;">
        <div style="font-size: 28px; margin-bottom: 10px;">⚠️</div>
        <h3 style="margin: 0 0 6px; font-size: 16px; font-weight: 800; color: var(--ms-amber);">${judulText}</h3>
        <p style="font-size: 12px; color: var(--ms-text-muted); margin: 0 0 18px; line-height: 1.5;">${pesanText}</p>
        <div style="display: flex; gap: 8px;">
          <button id="sipgn-btn-conf-no" class="ms-btn ms-btn-ghost" style="flex: 1; padding: 10px;">Batal</button>
          <button id="sipgn-btn-conf-yes" class="ms-btn ms-btn-primary" style="flex: 1; padding: 10px;">Ya, Lanjutkan</button>
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);
    document.getElementById('sipgn-btn-conf-yes').onclick = () => { overlay.remove(); onKonfirmasi(); };
    document.getElementById('sipgn-btn-conf-no').onclick = () => overlay.remove();
  }

  function tampilkanModalStatusSitus(judulText, pesanText, warnaTema = 'revoked') {
    const overlay = buatOverlayModal('sipgn-status-modal');
    const isHold = warnaTema === 'hold';
    const isExpired = warnaTema === 'expired';
    const devId = dapatkanDeviceID();

    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding: 26px 22px; border-radius: 24px; width: 420px; max-width: 92vw; text-align: center;">
        <div style="font-size: 36px; margin-bottom: 10px;">${isHold ? '⏸️' : isExpired ? '⏰' : '🚫'}</div>
        <h3 style="margin: 0 0 8px; font-size: 18px; font-weight: 800; color: ${isHold ? 'var(--ms-amber)' : 'var(--ms-rose)'};">${judulText}</h3>
        <div class="ms-bento" style="padding: 12px; font-size: 12px; color: var(--ms-text-sub); margin-bottom: 14px; text-align: left; line-height: 1.5;">${pesanText}</div>

        <div class="ms-bento" style="padding: 10px 12px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
          <div style="text-align: left;">
            <div style="font-size: 9.5px; color: var(--ms-text-muted); text-transform: uppercase; font-weight: 700;">Device ID</div>
            <div style="font-size: 12.5px; font-weight: 700; color: var(--ms-amber); font-family: var(--ms-font-mono);">${devId}</div>
          </div>
          <button id="sipgn-btn-copy-devid" class="ms-btn ms-btn-ghost" style="padding: 6px 10px;">📋 Salin</button>
        </div>

        ${isExpired ? `
          <div class="ms-bento" style="padding: 12px; margin-bottom: 14px; text-align: left;">
            <label style="display: block; font-size: 10px; font-weight: 700; color: var(--ms-cyan); margin-bottom: 6px; text-transform: uppercase;">Perpanjang Dengan Kode Voucher</label>
            <div style="display: flex; gap: 6px;">
              <input type="text" id="sipgn-expired-input-voucher" class="ms-input" placeholder="KODE VOUCHER" style="text-transform: uppercase; font-family: var(--ms-font-mono);" />
              <button id="sipgn-expired-btn-apply-voucher" class="ms-btn ms-btn-primary" style="padding: 0 14px;">Klaim</button>
            </div>
            <div id="sipgn-expired-voucher-feedback" style="font-size: 11px; min-height: 14px; margin-top: 6px; font-weight: 600;"></div>
          </div>
        ` : ''}

        <button id="sipgn-btn-reload-status" class="ms-btn ms-btn-ghost" style="width: 100%; padding: 11px;">🔄 Muat Ulang Halaman</button>
      </div>
    `;
    bantuAppendKeBody(overlay);

    const btnCopy = document.getElementById('sipgn-btn-copy-devid');
    if (btnCopy) {
      btnCopy.onclick = () => {
        navigator.clipboard.writeText(devId);
        tampilkanToast('Device ID disalin ke clipboard', 'success');
      };
    }

    if (isExpired) {
      const inputVoucher = document.getElementById('sipgn-expired-input-voucher');
      const btnApply = document.getElementById('sipgn-expired-btn-apply-voucher');
      const feedback = document.getElementById('sipgn-expired-voucher-feedback');
      btnApply.onclick = async () => {
        const kode = inputVoucher.value.trim().toUpperCase();
        if (!kode) { feedback.textContent = 'Masukkan kode voucher.'; feedback.style.color = 'var(--ms-rose)'; return; }
        btnApply.disabled = true; btnApply.textContent = '...';
        try {
          const res = await klaimVoucherVercel(kode);
          if (res.success) {
            overlay.remove();
            eksekusiSuksesPembayaran(0, devId, res.exp_date);
          } else {
            feedback.textContent = res.error || 'Voucher tidak valid.';
            feedback.style.color = 'var(--ms-rose)';
            btnApply.disabled = false; btnApply.textContent = 'Klaim';
          }
        } catch (e) {
          feedback.textContent = 'Gagal menghubungi server.';
          feedback.style.color = 'var(--ms-rose)';
          btnApply.disabled = false; btnApply.textContent = 'Klaim';
        }
      };
    }

    document.getElementById('sipgn-btn-reload-status').onclick = () => location.reload();
  }

  function klaimVoucherVercel(kodeVoucher) {
    return new Promise((resolve, reject) => {
      const token = dapatkanAuthToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      msXhr({
        method: 'POST',
        url: getVercelApiUrl(),
        headers,
        data: JSON.stringify({
          action: 'claim_voucher',
          voucher_code: kodeVoucher,
          device_id: dapatkanDeviceID(),
          user_id: dapatkanUserIdAktif()
        }),
        onload: (res) => { try { resolve(JSON.parse(res.responseText)); } catch (e) { reject('Respon tidak valid'); } },
        onerror: () => reject('Gagal terhubung')
      });
    });
  }

  function eksekusiSuksesPembayaran(jumlahHari, devId, expDateFromBackend = null) {
    let expDateTarget = expDateFromBackend;
    if (!expDateTarget) {
      let baseDate = new Date();
      if (currentDatabaseExpDate) {
        const expObj = new Date(currentDatabaseExpDate + 'T00:00:00');
        if (expObj > baseDate) baseDate = expObj;
      }
      baseDate.setDate(baseDate.getDate() + jumlahHari);
      expDateTarget = baseDate.toISOString().slice(0, 10);
    }
    currentDatabaseExpDate = expDateTarget;
    secureSetGM(LICENSE_STORAGE_KEY, buatLicenseKey(expDateTarget, devId, 'AutoPayment'));
    tampilkanToast(`Lisensi aktif hingga ${formatTanggalIndo(expDateTarget)}!`, 'success', 4500);
    mulaiJalankanSkrip();
  }

  /* ============================================================================
   * 8. ENCRYPTED DATA KPM VAULT, CSV IMPORT/EXPORT & AUTO CLOUD SYNC
   * ============================================================================ */
  /* Bidang bawaan sebuah KPM; dipakai saat memuat data & saat impor (hanya fallback status yang berbeda). */
  function lengkapiKpm(d, statusDariTerpakai) {
    return {
      terpakai: false,
      statusProses: d.statusProses || (statusDariTerpakai && d.terpakai ? 'pengantaran' : 'belum'),
      jamKeberangkatan: '',
      jamTibaTujuan: '',
      jamJadwalPengambilan: '',
      jamOmprengKembaliSPPG: '',
      jamMulaiCuci: '',
      porsiBalita: '',
      porsiIbuMenyusui: '',
      porsiIbuHamil: '',
      omprengKembaliAktual: '',
      omprengDicuciAktual: '',
      catatanSelisih: '',
      ...d,
    };
  }

  const DATA_AWAL = [
    {
      sekolah: 'SMAN 1 MEDAN',
      ritase: '1',
      batasWaktu: '10:00',
      porsiBesar: '5',
      porsiKecil: '5',
      porsiBalita: '',
      porsiIbuMenyusui: '',
      porsiIbuHamil: '',
      namaKurir: 'BUDIAWAN SUTARJO',
      platNomor: 'BK1234ABC',
      jamKeberangkatan: '10:00',
      jamTibaTujuan: '10:30',
      jamJadwalPengambilan: '11:00',
      jamOmprengKembaliSPPG: '12:00',
      jamMulaiCuci: '12:30',
      omprengKembaliAktual: '',
      omprengDicuciAktual: '',
      catatanSelisih: '',
      terpakai: false,
      statusProses: 'belum',
    },
  ];

  function muatData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [...DATA_AWAL];
      const decoded = raw.startsWith('MSV1:') ? _0xVault.dec(raw) : raw;
      const data = decoded ? JSON.parse(decoded) : [...DATA_AWAL];
      return data.map((d) => lengkapiKpm(d, true));
    } catch (e) {
      return [...DATA_AWAL];
    }
  }

  function jadwalkanAutoCloudSync(data) {
    if (!dapatkanAutoCloudSync() || !dapatkanAuthToken()) return;
    if (autoCloudSyncTimer) clearTimeout(autoCloudSyncTimer);
    cloudSyncState = 'syncing';

    autoCloudSyncTimer = setTimeout(() => {
      const backupPayload = {
        Application: 'SIPGN POP - Autofill',
        Version: CURRENT_VERSION,
        Developed: 'Mindspace Studio',
        dibuatPada: new Date().toISOString(),
        dataKPM: data,
      };
      const token = dapatkanAuthToken();
      msXhr({
        method: 'POST',
        url: getVercelApiUrl(),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        data: JSON.stringify({
          action: 'save_backup',
          device_id: dapatkanDeviceID(),
          user_id: dapatkanUserIdAktif(),
          backup_data: backupPayload,
          auto_delete_days: 3
        }),
        onload: (res) => {
          let hasil = null;
          try { hasil = JSON.parse(res.responseText); } catch (e) {}
          const sukses = res.status === 200 && hasil && hasil.success;
          cloudSyncState = sukses ? 'synced' : 'error';
          if (!sukses) tampilkanToast(`Backup cloud gagal: ${escapeHtml((hasil && hasil.error) || `HTTP ${res.status}`)}`, 'warning', 5000);
          const badgeEl = document.getElementById('ms-cloud-sync-pill');
          if (badgeEl) {
            badgeEl.textContent = sukses ? '☁️ Synced' : '☁️ Gagal';
            badgeEl.style.color = sukses ? 'var(--ms-emerald)' : 'var(--ms-amber)';
          }
        },
        onerror: () => {
          cloudSyncState = 'error';
          const badgeEl = document.getElementById('ms-cloud-sync-pill');
          if (badgeEl) {
            badgeEl.textContent = '☁️ Offline';
            badgeEl.style.color = 'var(--ms-amber)';
          }
        }
      });
    }, 2400);
  }

  let _undoStack = [], _redoStack = [], _lastSnap = null, _undoBusy = false;
  function simpanData(data, skipCloudSync = false) {
    try {
      const snap = JSON.stringify(data);
      if (!_undoBusy) { if (_lastSnap !== null && _lastSnap !== snap) { _undoStack.push(_lastSnap); if (_undoStack.length > 25) _undoStack.shift(); _redoStack = []; } }
      _lastSnap = snap;
    } catch (e) { /* abaikan */ }
    try {
      const cipher = _0xVault.enc(JSON.stringify(data));
      localStorage.setItem(STORAGE_KEY, cipher);
    } catch (e) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    if (!skipCloudSync) {
      jadwalkanAutoCloudSync(data);
    }
  }

  /* ============================================================================
   * v3.1.0 — Libur sekolah, catatan harian, deteksi perubahan halaman SIPGN, cek kesehatan
   * (tidak menyentuh Fake Camera / Jitter)
   * ============================================================================ */
  function undoRedoData(arah) {
    const dari = arah === 'undo' ? _undoStack : _redoStack, ke = arah === 'undo' ? _redoStack : _undoStack;
    if (!dari.length) { tampilkanToast(arah === 'undo' ? 'Tidak ada yang bisa dibatalkan.' : 'Tidak ada yang bisa diulang.', 'warning', 1800); return; }
    const sekarang = _lastSnap, target = dari.pop();
    try {
      if (sekarang !== null) ke.push(sekarang);
      _undoBusy = true; dataPenugasan = JSON.parse(target); if (indexTerpilih >= dataPenugasan.length) indexTerpilih = dataPenugasan.length - 1;
      simpanData(dataPenugasan);
    } finally { _undoBusy = false; }
    renderPanel(); tampilkanToast(arah === 'undo' ? '↩ Perubahan dibatalkan.' : '↪ Perubahan diulang.', 'success', 1800);
  }
  function eksporCSVKpm() {
    const kol = ['sekolah', 'ritase', 'batasWaktu', 'porsiBesar', 'porsiKecil', 'porsiBalita', 'porsiIbuMenyusui', 'porsiIbuHamil', 'namaKurir', 'platNomor', 'jamKeberangkatan', 'jamTibaTujuan', 'jamJadwalPengambilan', 'jamOmprengKembaliSPPG', 'statusProses'];
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const baris = [kol.join(',')].concat(dataPenugasan.map((d) => kol.map((k) => q(k === 'sekolah' || k === 'namaKurir' || k === 'platNomor' ? String(d[k] || '').replace(/^[=+\-@]/, "'$&") : d[k])).join(',')));
    const blob = new Blob(['\ufeff' + baris.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `kpm-${hariIniWIB()}.csv`; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    tampilkanToast(`${dataPenugasan.length} KPM diekspor ke CSV.`, 'success', 2200);
  }

  // Pengingat dini + hitung mundur (hanya pengingat; tidak mengubah data/jam apa pun)
  const _pengingatTerkirim = {};
  function bacaPengingat() { try { return localStorage.getItem('ms_pengingat_on') !== '0'; } catch (e) { return true; } }
  function mulaiPengingatDini() {
    const chip = document.createElement('div');
    chip.id = 'ms-countdown-chip';
    chip.style.cssText = 'position:fixed; left:12px; bottom:12px; z-index:2147483000; padding:6px 10px; border-radius:999px; font:700 11px system-ui,sans-serif; background:rgba(15,23,42,.9); color:#e2e8f0; border:1px solid rgba(255,255,255,.18); display:none; cursor:pointer;';
    chip.title = 'Klik untuk menyalakan/mematikan pengingat dini';
    chip.onclick = () => { try { localStorage.setItem('ms_pengingat_on', bacaPengingat() ? '0' : '1'); } catch (e) {} tampilkanToast(bacaPengingat() ? 'Pengingat dini menyala.' : 'Pengingat dini dimatikan.', 'info', 1800); tik(); };
    document.body.appendChild(chip);
    const tik = () => {
      try {
        const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), hari = hariIniWIB();
        const kand = dataPenugasan.filter((d) => (d.statusProses || 'belum') === 'belum' && !sedangLibur(d) && jamKeMenit(d.batasWaktu) !== null && jamKeMenit(d.batasWaktu) - m >= 0).sort((a, b) => jamKeMenit(a.batasWaktu) - jamKeMenit(b.batasWaktu));
        if (!kand.length) { chip.style.display = 'none'; return; }
        const d0 = kand[0], sisa = jamKeMenit(d0.batasWaktu) - m;
        chip.style.display = 'block';
        chip.textContent = `${bacaPengingat() ? '⏱' : '🔕'} ${String(d0.sekolah).slice(0, 22)} • ${sisa >= 60 ? Math.floor(sisa / 60) + 'j ' + (sisa % 60) + 'm' : sisa + ' mnt'}`;
        chip.style.borderColor = sisa <= 15 ? '#f59e0b' : 'rgba(255,255,255,.18)';
        if (!bacaPengingat()) return;
        kand.forEach((d) => [30, 15, 5].forEach((t) => {
          const sd = jamKeMenit(d.batasWaktu) - m, key = `${hari}|${d.sekolah}|${d.batasWaktu}|${t}`;
          if (sd <= t && sd > t - 3 && !_pengingatTerkirim[key]) {
            _pengingatTerkirim[key] = true;
            tampilkanToast(`⏰ ${escapeHtml(d.sekolah)} — batas ${d.batasWaktu} (${sd} menit lagi)`, t <= 5 ? 'error' : 'warning', 7000);
            catatAktivitas(`Pengingat: ${d.sekolah} ${sd} menit lagi`, 'warning');
          }
        }));
      } catch (e) { /* abaikan */ }
    };
    tik(); setInterval(tik, 30000);
  }
  const CATATAN_KEY = 'sipgn_catatan_harian';
  const HEALTH_KEY = 'sipgn_health_baseline';
  let alertHalamanSIPGN = null;
  let _diagnosaSiap = null;

  function hariIniWIB() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }); }
  function sedangLibur(k, hari) {
    const h = hari || hariIniWIB(), d = String((k && k.liburDari) || ''), s = String((k && k.liburSampai) || '');
    return Boolean(d && s && h >= d && h <= s);
  }
  function kpmAktifList() { return (Array.isArray(dataPenugasan) ? dataPenugasan : []).filter((d) => !sedangLibur(d)); }
  function geserKPMAktif(arah) {
    const n = dataPenugasan.length;
    if (!n) return -1;
    let idx = indexTerpilih;
    for (let i = 0; i < n; i++) {
      idx = (idx + arah + n) % n;
      if (!sedangLibur(dataPenugasan[idx])) return idx;
    }
    return indexTerpilih;
  }
  function muatCatatanHarian() {
    try { const o = JSON.parse(localStorage.getItem(CATATAN_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
  }
  function simpanCatatanHari(tgl, teks) {
    const o = muatCatatanHarian();
    if (teks) o[tgl] = String(teks).slice(0, 600); else delete o[tgl];
    const batas = new Date(Date.now() - 60 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    Object.keys(o).forEach((k) => { if (k < batas) delete o[k]; });
    try { localStorage.setItem(CATATAN_KEY, JSON.stringify(o)); } catch (e) {}
  }
  function ambilCatatanHari(tgl) { return muatCatatanHarian()[tgl || hariIniWIB()] || ''; }

  function renderPanelLibur(container, daftar) {
    if (!daftar.length) return;
    const box = document.createElement('div');
    box.className = 'ms-bento';
    box.style.cssText = 'padding:10px 12px; margin-top:8px; font-size:11px;';
    box.innerHTML = `<div style="font-weight:800; margin-bottom:6px;">🏖️ Sedang libur (${daftar.length}) — tidak masuk hitungan</div>` +
      daftar.map((d) => `<div style="display:flex; justify-content:space-between; gap:8px; color:var(--ms-text-muted); padding:2px 0;"><span>${escapeHtml(d.sekolah)}</span><span>${escapeHtml(formatTanggalIndo(d.liburDari))} – ${escapeHtml(formatTanggalIndo(d.liburSampai))}</span></div>`).join('');
    container.appendChild(box);
  }

  function tampilkanModalCatatanHarian() {
    const overlay = buatOverlayModal('sipgn-catatan-modal');
    const hari = hariIniWIB();
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding:20px; border-radius:22px; width:460px; max-width:94vw; max-height:88vh; overflow-y:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; font-size:15px; font-weight:800;">📝 Catatan Cepat Harian</h3>
          <button id="ms-note-close" class="ms-btn ms-btn-ghost" style="width:28px; height:28px; border-radius:50%; padding:0;">✕</button>
        </div>
        <input id="ms-note-date" type="date" class="ms-input" value="${hari}" style="margin-bottom:8px;" />
        <textarea id="ms-note-text" class="ms-input" rows="4" maxlength="600" placeholder="Kendala, cuaca, keterlambatan, dll." style="resize:vertical;"></textarea>
        <div style="display:flex; gap:8px; margin-top:10px;">
          <button id="ms-note-save" class="ms-btn ms-btn-emerald" style="flex:1; padding:9px;">💾 Simpan</button>
        </div>
        <div id="ms-note-list" style="margin-top:14px; font-size:11px;"></div>
      </div>`;
    bantuAppendKeBody(overlay);
    const dEl = overlay.querySelector('#ms-note-date'), tEl = overlay.querySelector('#ms-note-text'), lEl = overlay.querySelector('#ms-note-list');
    const muat = () => { tEl.value = ambilCatatanHari(dEl.value); };
    const daftar = () => {
      const o = muatCatatanHarian(), ks = Object.keys(o).sort().reverse().slice(0, 7);
      lEl.innerHTML = ks.length ? '<div style="font-weight:800; margin-bottom:4px;">7 catatan terakhir</div>' + ks.map((k) => `<div style="padding:4px 0; border-top:1px solid var(--ms-border);"><b>${escapeHtml(formatTanggalIndo(k))}</b><div style="color:var(--ms-text-muted);">${escapeHtml(o[k])}</div></div>`).join('') : '';
    };
    dEl.onchange = muat; muat(); daftar();
    overlay.querySelector('#ms-note-close').onclick = () => overlay.remove();
    overlay.querySelector('#ms-note-save').onclick = () => {
      simpanCatatanHari(dEl.value || hari, tEl.value.trim());
      tampilkanToast('Catatan tersimpan (ikut backup cloud).', 'success', 2200);
      catatAktivitas('Catatan harian disimpan', 'info');
      daftar();
    };
  }

  /* ---- Deteksi perubahan halaman SIPGN ---- */
  function kunciHalamanSIPGN() {
    const p = location.pathname;
    if (p.includes('/distribution/new')) return 'distribusi-baru';
    if (p.includes('/cooking/new')) return /(?:^|[?&])step=2(?:&|$)/.test(location.search) ? 'masak-langkah2' : 'masak-langkah1';
    return null;
  }
  function sidikJariHalaman() {
    const set = new Set();
    document.querySelectorAll('label, th, legend, h1, h2, h3').forEach((el) => {
      if (el.closest('#sipgn-autofill-panel') || el.closest('.ms-ui-root') || el.closest('[id^="sipgn-"]')) return;
      const t = (el.textContent || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (t.length >= 3 && t.length <= 40 && !/\d{3,}/.test(t)) set.add(t);
    });
    return [...set].sort().slice(0, 80);
  }
  function bacaBaseline() { try { return JSON.parse(localStorage.getItem(HEALTH_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function jadikanAcuanHalaman(kunci, labels) {
    const b = bacaBaseline(); b[kunci] = labels; try { localStorage.setItem(HEALTH_KEY, JSON.stringify(b)); } catch (e) {}
    if (alertHalamanSIPGN && alertHalamanSIPGN.kunci === kunci) alertHalamanSIPGN = null;
  }
  function bandingkanHalaman(kunci, now) {
    const base = bacaBaseline()[kunci];
    if (!Array.isArray(base) || base.length < 6) { if (now.length >= 6) jadikanAcuanHalaman(kunci, now); return null; }
    const a = new Set(base), b = new Set(now);
    const irisan = [...a].filter((x) => b.has(x)).length, gabung = new Set([...a, ...b]).size;
    const skor = gabung ? irisan / gabung : 1;
    return { kunci, skor, hilang: base.filter((x) => !b.has(x)).slice(0, 8), baru: now.filter((x) => !a.has(x)).slice(0, 8), now };
  }
  let _kunciTerakhir = null, _sidikTerakhir = '', _sudahPeringatan = {};
  function mulaiPemantauHalamanSIPGN() {
    setInterval(() => {
      const k = kunciHalamanSIPGN();
      if (!k) { _kunciTerakhir = null; return; }
      const labels = sidikJariHalaman(), sig = labels.join('|');
      if (k !== _kunciTerakhir) { _kunciTerakhir = k; _sidikTerakhir = sig; return; }  // tunggu stabil satu siklus
      if (sig !== _sidikTerakhir) { _sidikTerakhir = sig; return; }
      const hasil = bandingkanHalaman(k, labels);
      if (hasil && hasil.skor < 0.6) {
        alertHalamanSIPGN = hasil;
        if (!_sudahPeringatan[k]) {
          _sudahPeringatan[k] = true;
          tampilkanToast('⚠️ Tampilan halaman SIPGN tampak berubah. Autofill bisa kurang akurat — buka Asisten AI & pilih "🛠️ Diagnosa Form", atau cek Kesehatan Skrip.', 'warning', 7500);
          aiPromptTertunda = null; _diagnosaSiap = 'Tampilan halaman SIPGN berubah. Panggil diagnosa_halaman lalu jelaskan penyebab kemungkinan, dampak ke autofill, dan langkah perbaikan.';
          catatAktivitas(`Halaman SIPGN berubah (${k}, kemiripan ${Math.round(hasil.skor * 100)}%)`, 'warning');
        }
      } else if (hasil && alertHalamanSIPGN && alertHalamanSIPGN.kunci === k) { alertHalamanSIPGN = null; }
    }, 2500);
  }

  /* ---- Cek kesehatan skrip ---- */
  /* ---- Pusat Bantuan & Tiket (terhubung ke tiket portal MindHUB) ---- */
  function tiketPost(payload) {
    return new Promise((resolve) => {
      const token = dapatkanAuthToken();
      if (!token) return resolve({ ok: false, sesi: true, pesan: 'Belum login. Masuk dahulu.' });
      msXhr({ method: 'POST', url: getAuthApiUrl(), timeout: 25000, headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, data: JSON.stringify(payload),
        onload: (r) => { let j = null; try { j = JSON.parse(r.responseText); } catch (e) { /* abaikan */ } resolve(j && j.success !== false && r.status === 200 ? { ok: true, j } : { ok: false, sesi: r.status === 401, pesan: (j && (j.message || j.error)) || 'Gagal memproses (kode ' + r.status + ').' }); },
        onerror: () => resolve({ ok: false, pesan: 'Tidak bisa terhubung ke server.' }), ontimeout: () => resolve({ ok: false, pesan: 'Waktu habis.' }) });
    });
  }
  const TIKET_STATUS = { open: 'Terbuka', in_progress: 'Diproses', waiting_user: 'Menunggu Anda', resolved: 'Selesai', closed: 'Ditutup' };
  const TIKET_WARNA = { open: '#f59e0b', in_progress: '#38bdf8', waiting_user: '#f472b6', resolved: '#34d399', closed: '#94a3b8' };
  const TIKET_KAT = { userscript: ['🧩', 'Userscript'], lisensi: ['🔑', 'Lisensi'], pembayaran: ['💳', 'Pembayaran'], akun: ['👤', 'Akun'], backup: ['☁️', 'Backup'], umum: ['💬', 'Umum'], saran: ['💡', 'Saran'] };
  const TIKET_FAQ = [
    ['Form SIPGN tidak terisi / salah isi', 'Buka tab ✨ AI lalu pilih "Diagnosa Form", atau periksa 🩺 Kesehatan Skrip. Pastikan versi skrip terbaru.'],
    ['Lisensi belum aktif setelah bayar', 'QRIS dikonfirmasi admin setelah dicocokkan dengan mutasi. Bila lebih dari 1 jam, buat tiket kategori Pembayaran + bukti bayar.'],
    ['Cara memperpanjang masa aktif', 'Buka menu Pembayaran/Perpanjang di panel, pilih paket, bayar QRIS. Device ID terisi otomatis.'],
    ['Pindah lisensi ke perangkat baru', 'Buat tiket kategori Lisensi dengan Device ID lama dan baru. Admin memindahkan setelah verifikasi.'],
    ['Sesi login berakhir', 'Tekan Login Ulang di jendela ini, atau keluar lalu masuk kembali dari panel.'],
    ['Data KPM hilang', 'Pulihkan dari Backup Cloud (portal MindHUB > Backup Cloud) atau gunakan tombol ↩ di tab Daftar.']
  ];
  function tiketWaktu(d) { const s = (Date.now() - new Date(d)) / 1000; if (isNaN(s)) return '-'; if (s < 60) return 'baru saja'; if (s < 3600) return Math.floor(s / 60) + ' mnt lalu'; if (s < 86400) return Math.floor(s / 3600) + ' jam lalu'; return Math.floor(s / 86400) + ' hari lalu'; }
  function pasangCssTiket() {
    if (document.getElementById('ms-tk-css')) return;
    const st = document.createElement('style'); st.id = 'ms-tk-css';
    st.textContent = `.ms-tk-box{padding:0;border-radius:24px;width:480px;max-width:95vw;height:min(660px,88vh);display:flex;flex-direction:column;overflow:hidden}
.ms-tk-head{padding:16px 18px 10px;display:flex;align-items:center;gap:10px}.ms-tk-head h3{margin:0;font-size:15px;font-weight:800;flex:1}
.ms-tk-live{font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(255,255,255,.08);display:flex;gap:5px;align-items:center}
.ms-tk-dot{width:7px;height:7px;border-radius:50%;background:#94a3b8}.ms-tk-dot.on{background:#34d399;box-shadow:0 0 0 3px rgba(52,211,153,.25)}
.ms-tk-tabs{display:flex;gap:6px;padding:0 18px 10px}.ms-tk-tab{flex:1;padding:8px 6px;border-radius:12px;border:1px solid var(--ms-border);background:transparent;color:var(--ms-text-muted);font-weight:800;font-size:11px;cursor:pointer}
.ms-tk-tab.on{background:linear-gradient(135deg,color-mix(in srgb,var(--ms-cyan) 24%,transparent),color-mix(in srgb,var(--ms-violet,#a78bfa) 24%,transparent));color:var(--ms-text-main);border-color:color-mix(in srgb,var(--ms-cyan) 45%,transparent)}
.ms-tk-main{flex:1;overflow:auto;padding:4px 18px 14px;font-size:11.5px}
.ms-tk-card{padding:11px 12px;border-radius:14px;margin-bottom:8px;border:1px solid var(--ms-border);background:rgba(255,255,255,.05);cursor:pointer;display:flex;gap:10px;align-items:center;transition:transform .15s}
.ms-tk-card:hover{transform:translateY(-1px)}.ms-tk-ic{width:36px;height:36px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:17px;background:rgba(255,255,255,.08);flex-shrink:0}
.ms-tk-pill{font-size:9.5px;font-weight:800;padding:3px 8px;border-radius:99px;white-space:nowrap;color:#0f172a}
.ms-tk-chip{padding:5px 10px;border-radius:99px;border:1px solid var(--ms-border);background:transparent;color:var(--ms-text-muted);font-size:10.5px;font-weight:700;cursor:pointer}.ms-tk-chip.on{background:color-mix(in srgb,var(--ms-cyan) 22%,transparent);color:var(--ms-text-main)}
.ms-tk-step{display:flex;align-items:center;margin:8px 0 10px}.ms-tk-s{flex:1;text-align:center;font-size:9px;color:var(--ms-text-muted);position:relative}.ms-tk-s i{display:block;width:12px;height:12px;border-radius:50%;margin:0 auto 3px;background:rgba(255,255,255,.14)}.ms-tk-s.done i{background:#34d399}.ms-tk-s.cur i{background:var(--ms-cyan);box-shadow:0 0 0 3px color-mix(in srgb,var(--ms-cyan) 30%,transparent)}.ms-tk-s.cur{color:var(--ms-text-main);font-weight:800}
.ms-tk-b{max-width:84%;padding:8px 11px;border-radius:15px;white-space:pre-wrap;word-break:break-word;line-height:1.45}.ms-tk-b.me{align-self:flex-end;background:linear-gradient(135deg,color-mix(in srgb,var(--ms-cyan) 35%,transparent),color-mix(in srgb,var(--ms-violet,#a78bfa) 35%,transparent));border-bottom-right-radius:5px}
.ms-tk-b.ad{align-self:flex-start;background:rgba(99,102,241,.13);border:1px solid rgba(99,102,241,.2);border-bottom-left-radius:5px}.ms-tk-b.sy{align-self:center;background:transparent;color:var(--ms-text-muted);font-size:10px;text-align:center}
.ms-tk-meta{font-size:9.5px;color:var(--ms-text-muted);margin-bottom:2px}.ms-tk-foot{padding:10px 18px 14px;border-top:1px solid var(--ms-border)}
.ms-tk-in{width:100%;box-sizing:border-box}.ms-tk-box .ms-btn:not(#ms-tk-x){min-height:46px !important;height:auto !important;padding:12px 16px !important;font-size:12.5px !important;font-weight:800 !important;display:flex !important;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;line-height:1.2}
#ms-tk-x{min-width:36px;min-height:36px}
.ms-tk-star{font-size:22px;cursor:pointer;opacity:.35}.ms-tk-star.on{opacity:1}`;
    document.head.appendChild(st);
  }
  function tampilkanModalTiket(awal) {
    pasangCssTiket();
    const ov = buatOverlayModal('ms-tiket-modal');
    let tab = 'tiket', filter = 'aktif', cari = '', poll = null, cache = { T: [], st: {} };
    ov.innerHTML = `<div class="ms-aurora-shell ms-modal-box ms-tk-box">
      <div class="ms-tk-head"><div style="font-size:20px;">🛟</div><h3>Pusat Bantuan</h3><span class="ms-tk-live" id="ms-tk-live"><i class="ms-tk-dot"></i><span>…</span></span><button id="ms-tk-x" class="ms-btn ms-btn-ghost" style="padding:4px 10px;">✕</button></div>
      <div class="ms-tk-tabs"><button class="ms-tk-tab" data-t="tiket">🎫 Tiket</button><button class="ms-tk-tab" data-t="baru">✍️ Tiket Baru</button><button class="ms-tk-tab" data-t="faq">❓ FAQ</button></div>
      <div class="ms-tk-main" id="ms-tk-body">Memuat…</div></div>`;
    bantuAppendKeBody(ov);
    const B = () => ov.querySelector('#ms-tk-body');
    const tutup = () => { if (poll) clearInterval(poll); ov.remove(); };
    ov.querySelector('#ms-tk-x').onclick = tutup;
    const tandaiTab = () => ov.querySelectorAll('.ms-tk-tab').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const galat = (t, sesi) => `<div style="padding:10px 12px;border-radius:12px;margin:8px 0;background:rgba(239,68,68,.13);">${escapeHtml(t)}${sesi ? '<button id="ms-tk-relogin" class="ms-btn ms-btn-cyan" style="width:100%;margin-top:8px;">🔑 Login Ulang</button>' : ''}</div>`;
    const pasangRelogin = () => { const b = ov.querySelector('#ms-tk-relogin'); if (b) b.onclick = () => { tutup(); keluarTanpaKonfirmasi(); }; };
    const setLive = (online) => { const el = ov.querySelector('#ms-tk-live'); if (!el) return; el.querySelector('i').className = 'ms-tk-dot' + (online ? ' on' : ''); el.querySelector('span').textContent = online ? 'Admin online' : 'Admin offline'; };
    const pill = (st) => `<span class="ms-tk-pill" style="background:${TIKET_WARNA[st] || '#94a3b8'}">${escapeHtml(TIKET_STATUS[st] || st)}</span>`;

    const daftar = async (info) => {
      tab = 'tiket'; tandaiTab(); B().innerHTML = '<div style="color:var(--ms-text-muted);padding:20px 0;text-align:center;">Memuat tiket…</div>';
      const [st, ls] = await Promise.all([tiketPost({ action: 'support_status' }), tiketPost({ action: 'ticket_list' })]);
      if (st.ok) { cache.st = st.j; setLive(!!st.j.admin_online); }
      if (!ls.ok) { B().innerHTML = galat(ls.pesan, ls.sesi); pasangRelogin(); return; }
      cache.T = ls.j.tickets || []; gambarDaftar(info);
    };
    const gambarDaftar = (info) => {
      const T = cache.T, n = (f) => T.filter((t) => f === 'aktif' ? !['resolved', 'closed'].includes(t.status) : f === 'selesai' ? ['resolved', 'closed'].includes(t.status) : true).length;
      const tampil = T.filter((t) => (filter === 'aktif' ? !['resolved', 'closed'].includes(t.status) : filter === 'selesai' ? ['resolved', 'closed'].includes(t.status) : true) && (!cari || (t.subject + ' ' + t.code).toLowerCase().includes(cari)));
      const menunggu = T.filter((t) => t.status === 'waiting_user').length;
      B().innerHTML = `${info ? `<div style="padding:9px 12px;border-radius:12px;margin-bottom:8px;background:rgba(52,211,153,.14);">${escapeHtml(info)}</div>` : ''}
        ${menunggu ? `<div style="padding:9px 12px;border-radius:12px;margin-bottom:8px;background:rgba(244,114,182,.15);">💬 ${menunggu} tiket menunggu balasan Anda.</div>` : ''}
        <input id="ms-tk-q" class="ms-input ms-tk-in" placeholder="🔍 Cari tiket…" value="${escapeHtml(cari)}" style="margin-bottom:8px;" />
        <div style="display:flex;gap:6px;margin-bottom:10px;">${[['aktif', 'Aktif'], ['selesai', 'Selesai'], ['semua', 'Semua']].map(([k, l]) => `<button class="ms-tk-chip ${filter === k ? 'on' : ''}" data-f="${k}">${l} (${n(k)})</button>`).join('')}<span style="flex:1"></span><button id="ms-tk-refresh" class="ms-tk-chip" title="Muat ulang">⟳</button></div>
        ${tampil.length ? tampil.map((t) => { const k = TIKET_KAT[t.category] || TIKET_KAT.umum; return `<div class="ms-tk-card" data-id="${Number(t.id)}"><div class="ms-tk-ic">${k[0]}</div><div style="flex:1;min-width:0;"><div style="font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(t.subject)}</div><div style="color:var(--ms-text-muted);font-size:10px;margin-top:2px;">${escapeHtml(t.code)} • ${escapeHtml(k[1])} • ${escapeHtml(tiketWaktu(t.updated_at))}</div></div>${pill(t.status)}</div>`; }).join('') : `<div style="text-align:center;padding:26px 8px;color:var(--ms-text-muted);"><div style="font-size:30px;">📭</div>${T.length ? 'Tidak ada tiket pada filter ini.' : 'Belum ada tiket. Cek FAQ atau buat tiket baru.'}</div>`}
        <div style="margin-top:10px;text-align:center;color:var(--ms-text-muted);font-size:10.5px;">${cache.st && cache.st.sla ? escapeHtml(cache.st.sla) : 'Dibalas saat admin online.'}<br>Atau email: <a href="mailto:support@minduniverse.id" style="color:var(--ms-cyan);">support@minduniverse.id</a></div>`;
      const q = B().querySelector('#ms-tk-q'); q.oninput = () => { cari = q.value.toLowerCase().trim(); const p = q.selectionStart; gambarDaftar(); const q2 = B().querySelector('#ms-tk-q'); if (q2) { q2.focus(); q2.setSelectionRange(p, p); } };
      B().querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { filter = b.dataset.f; gambarDaftar(); }; });
      B().querySelector('#ms-tk-refresh').onclick = () => daftar();
      B().querySelectorAll('.ms-tk-card').forEach((c) => { c.onclick = () => detail(c.dataset.id); });
    };

    const baru = (pf) => {
      pf = pf && typeof pf === 'object' && !pf.target ? pf : {};
      tab = 'baru'; tandaiTab();
      let draft = {}; try { draft = JSON.parse(localStorage.getItem('ms_tk_draft') || '{}'); } catch (e) { /* abaikan */ }
      const v = (k) => escapeHtml(pf[k] != null ? pf[k] : (draft[k] || ''));
      B().innerHTML = `<div style="color:var(--ms-text-muted);margin-bottom:8px;">Pilih kategori:</div>
        <div id="ms-tk-cats" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">${Object.entries(TIKET_KAT).map(([k, [ic, l]]) => `<button class="ms-tk-chip ${(pf.kategori || draft.kat || 'userscript') === k ? 'on' : ''}" data-k="${k}">${ic} ${l}</button>`).join('')}</div>
        <div style="display:flex;gap:6px;margin-bottom:10px;">${[['rendah', '🟢 Rendah'], ['normal', '🟡 Normal'], ['tinggi', '🔴 Tinggi']].map(([k, l]) => `<button class="ms-tk-chip ${(draft.pri || 'normal') === k ? 'on' : ''}" data-p="${k}" style="flex:1;">${l}</button>`).join('')}</div>
        <input id="ms-tk-sub" class="ms-input ms-tk-in" maxlength="120" placeholder="Judul singkat (min. 4 karakter)" value="${v('judul')}" style="margin-bottom:8px;" />
        <textarea id="ms-tk-msg" class="ms-textarea ms-tk-in" rows="6" maxlength="3500" placeholder="Apa yang terjadi? Kapan mulai? Langkah yang sudah dicoba?">${v('pesan')}</textarea>
        <div style="display:flex;justify-content:space-between;color:var(--ms-text-muted);font-size:10px;margin:3px 0 8px;"><span>Draf tersimpan otomatis</span><span id="ms-tk-cnt">0/3500</span></div>
        <label style="display:flex;gap:7px;align-items:center;margin-bottom:10px;color:var(--ms-text-muted);"><input type="checkbox" id="ms-tk-diag" checked /> Lampirkan info diagnosis (versi, halaman, galat terakhir)</label>
        <div id="ms-tk-err"></div><button id="ms-tk-send" class="ms-btn ms-btn-aurora" style="width:100%;padding:11px;">Kirim Tiket</button>`;
      const st = { kat: pf.kategori || draft.kat || 'userscript', pri: draft.pri || 'normal' };
      const simpan = () => { try { localStorage.setItem('ms_tk_draft', JSON.stringify({ judul: B().querySelector('#ms-tk-sub').value, pesan: B().querySelector('#ms-tk-msg').value, kat: st.kat, pri: st.pri })); } catch (e) { /* abaikan */ } };
      const cnt = () => { B().querySelector('#ms-tk-cnt').textContent = B().querySelector('#ms-tk-msg').value.length + '/3500'; };
      B().querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { st.kat = b.dataset.k; B().querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); simpan(); }; });
      B().querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { st.pri = b.dataset.p; B().querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('on', x === b)); simpan(); }; });
      B().querySelector('#ms-tk-sub').oninput = simpan; B().querySelector('#ms-tk-msg').oninput = () => { cnt(); simpan(); }; cnt();
      B().querySelector('#ms-tk-send').onclick = async (e) => {
        const btn = e.currentTarget; if (btn.disabled) return;
        let msg = B().querySelector('#ms-tk-msg').value.trim();
        if (B().querySelector('#ms-tk-diag').checked) { try { const g = AGEN_IMPL.diagnosa_halaman(); msg += `\n\n--- Info diagnosis ---\nVersi skrip: ${g.versi}\nHalaman: ${g.halaman}\nKemiripan halaman: ${g.perbandingan && g.perbandingan.kemiripan || '-'}\nGalat JS: ${(g.galatJS || []).map((x) => x.pesan).join(' | ') || '-'}`; } catch (er) { /* abaikan */ } }
        btn.disabled = true; btn.textContent = 'Mengirim…';
        const r = await tiketPost({ action: 'ticket_create', category: st.kat, priority: st.pri, subject: B().querySelector('#ms-tk-sub').value.trim(), message: msg });
        if (!r.ok) { btn.disabled = false; btn.textContent = 'Kirim Tiket'; B().querySelector('#ms-tk-err').innerHTML = galat(r.pesan, r.sesi); pasangRelogin(); return; }
        try { localStorage.removeItem('ms_tk_draft'); } catch (e2) { /* abaikan */ }
        catatAktivitas('Tiket bantuan dibuat: ' + r.j.ticket.code, 'success');
        filter = 'aktif'; daftar('Tiket ' + r.j.ticket.code + ' terkirim. ' + (r.j.admin_online ? 'Admin sedang online.' : 'Akan dibalas saat admin online.'));
      };
    };

    const faq = () => {
      tab = 'faq'; tandaiTab();
      B().innerHTML = `<input id="ms-tk-fq" class="ms-input ms-tk-in" placeholder="🔍 Cari jawaban…" style="margin-bottom:10px;" /><div id="ms-tk-fl"></div>
        <div style="display:flex;gap:6px;margin-top:12px;"><button id="ms-tk-ai" class="ms-btn ms-btn-ghost" style="flex:1;">✨ Tanya AI</button><button id="ms-tk-mail" class="ms-btn ms-btn-ghost" style="flex:1;">✉️ Email Support</button></div>`;
      const gambar = () => { const q = B().querySelector('#ms-tk-fq').value.toLowerCase(); const L = TIKET_FAQ.filter((f) => !q || (f[0] + f[1]).toLowerCase().includes(q)); B().querySelector('#ms-tk-fl').innerHTML = L.length ? L.map((f) => `<details class="ms-tk-card" style="display:block;cursor:default;"><summary style="cursor:pointer;font-weight:800;">${escapeHtml(f[0])}</summary><div style="margin-top:6px;color:var(--ms-text-muted);line-height:1.5;">${escapeHtml(f[1])}</div></details>`).join('') : '<div style="text-align:center;color:var(--ms-text-muted);padding:16px;">Tidak ada hasil. Buat tiket baru.</div>'; };
      B().querySelector('#ms-tk-fq').oninput = gambar; gambar();
      B().querySelector('#ms-tk-ai').onclick = () => { tutup(); activeTab = 'ai'; renderPanel(); };
      B().querySelector('#ms-tk-mail').onclick = () => { window.open('mailto:support@minduniverse.id?subject=' + encodeURIComponent('Bantuan SIPGN Autofill v' + CURRENT_VERSION), '_blank'); };
    };

    const detail = async (id, diam) => {
      tab = 'tiket'; tandaiTab();
      if (!diam) B().innerHTML = '<div style="color:var(--ms-text-muted);padding:20px 0;text-align:center;">Memuat percakapan…</div>';
      const r = await tiketPost({ action: 'ticket_get', id: Number(id) });
      if (!r.ok) { B().innerHTML = galat(r.pesan, r.sesi); pasangRelogin(); return; }
      setLive(!!r.j.admin_online);
      const t = r.j.ticket, M = r.j.messages || [], tutupT = t.status === 'closed';
      const langkah = [['open', 'Dikirim'], ['in_progress', 'Diproses'], ['waiting_user', 'Menunggu'], ['resolved', 'Selesai'], ['closed', 'Ditutup']], idx = langkah.findIndex((x) => x[0] === t.status);
      const k = TIKET_KAT[t.category] || TIKET_KAT.umum;
      const draftBalas = (B().querySelector('#ms-tk-rep') || {}).value || '';
      B().innerHTML = `<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;"><button id="ms-tk-back" class="ms-tk-chip">← Kembali</button><span style="flex:1"></span><button id="ms-tk-copy" class="ms-tk-chip" title="Salin kode tiket">📋 ${escapeHtml(t.code)}</button></div>
        <div style="font-weight:800;font-size:13px;line-height:1.35;">${escapeHtml(t.subject)}</div>
        <div style="color:var(--ms-text-muted);font-size:10px;margin:3px 0;">${k[0]} ${escapeHtml(k[1])} • prioritas ${escapeHtml(t.priority || 'normal')} • dibuat ${escapeHtml(tiketWaktu(t.created_at))}</div>
        <div class="ms-tk-step">${langkah.map((x, i) => `<div class="ms-tk-s ${i < idx ? 'done' : i === idx ? 'cur' : ''}"><i></i>${x[1]}</div>`).join('')}</div>
        <div id="ms-tk-msgs" style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">${M.map((m) => m.author_role === 'system' ? `<div class="ms-tk-b sy">⚙️ ${escapeHtml(m.body)}</div>` : `<div class="ms-tk-b ${m.author_role === 'admin' ? 'ad' : 'me'}"><div class="ms-tk-meta">${m.author_role === 'admin' ? '🛠️ Admin' : '👤 Anda'} • ${escapeHtml(tiketWaktu(m.created_at))}</div>${escapeHtml(m.body)}</div>`).join('')}</div>
        <div id="ms-tk-err"></div>
        ${tutupT ? `<div style="text-align:center;color:var(--ms-text-muted);margin-bottom:8px;">Tiket ditutup${t.rating ? ' • penilaian ' + '★'.repeat(t.rating) : ''}.</div><button id="ms-tk-reopen" class="ms-btn ms-btn-cyan" style="width:100%;">Buka Ulang Tiket</button>` : `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">${['Terima kasih 🙏', 'Sudah saya coba, masih sama', 'Ini info tambahan:'].map((q) => `<button class="ms-tk-chip" data-q="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}</div>
        <textarea id="ms-tk-rep" class="ms-textarea ms-tk-in" rows="3" placeholder="Tulis balasan… (Ctrl+Enter untuk kirim)"></textarea>
        <div style="display:flex;gap:10px;margin-top:10px;"><button id="ms-tk-close" class="ms-btn ms-btn-ghost" style="flex:1;padding:14px 10px;font-size:12.5px;font-weight:800;min-height:46px;">✔ Selesai, Tutup</button><button id="ms-tk-rsend" class="ms-btn ms-btn-aurora" style="flex:1.3;padding:14px 10px;font-size:13px;font-weight:800;min-height:46px;">Kirim</button></div>`}`;
      const box = ov.querySelector('.ms-tk-main'); if (!diam) box.scrollTop = box.scrollHeight;
      const rep = B().querySelector('#ms-tk-rep'); if (rep && draftBalas) rep.value = draftBalas;
      B().querySelector('#ms-tk-back').onclick = () => { if (poll) { clearInterval(poll); poll = null; } daftar(); };
      B().querySelector('#ms-tk-copy').onclick = () => { try { navigator.clipboard.writeText(t.code); tampilkanToast('Kode tiket disalin.', 'success', 1500); } catch (e) { /* abaikan */ } };
      const aksi = async (payload) => { const x = await tiketPost(payload); if (!x.ok) { B().querySelector('#ms-tk-err').innerHTML = galat(x.pesan, x.sesi); pasangRelogin(); return; } detail(id); };
      const kirim = () => { const m = rep.value.trim(); if (m.length < 2) return; const b = B().querySelector('#ms-tk-rsend'); b.disabled = true; b.textContent = 'Mengirim…'; aksi({ action: 'ticket_reply', id: Number(id), message: m }); };
      if (rep) { B().querySelector('#ms-tk-rsend').onclick = kirim; rep.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); kirim(); } }; B().querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { rep.value = (rep.value ? rep.value + ' ' : '') + b.dataset.q + (b.dataset.q.endsWith(':') ? ' ' : ''); rep.focus(); }; }); }
      const cl = B().querySelector('#ms-tk-close');
      if (cl) cl.onclick = () => { B().querySelector('#ms-tk-err').innerHTML = `<div style="padding:10px;border-radius:12px;background:rgba(255,255,255,.07);text-align:center;margin-bottom:8px;">Beri penilaian layanan<div id="ms-tk-stars" style="margin:4px 0;">${[1, 2, 3, 4, 5].map((n) => `<span class="ms-tk-star on" data-n="${n}">★</span>`).join('')}</div><button id="ms-tk-yes" class="ms-btn ms-btn-cyan" style="width:100%;">Tutup Tiket</button></div>`; let nilai = 5; B().querySelectorAll('.ms-tk-star').forEach((s2) => { s2.onclick = () => { nilai = Number(s2.dataset.n); B().querySelectorAll('.ms-tk-star').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) <= nilai)); }; }); B().querySelector('#ms-tk-yes').onclick = () => aksi({ action: 'ticket_set_status', id: Number(id), status: 'closed', rating: nilai }); };
      const ro = B().querySelector('#ms-tk-reopen'); if (ro) ro.onclick = () => aksi({ action: 'ticket_set_status', id: Number(id), status: 'open' });
      if (poll) clearInterval(poll);
      poll = setInterval(() => { if (!document.body.contains(ov)) { clearInterval(poll); return; } const a = document.activeElement; if (a && a.id === 'ms-tk-rep' && a.value) return; if (!tutupT) detail(id, true); }, 30000);
    };

    ov.querySelectorAll('.ms-tk-tab').forEach((b) => { b.onclick = () => { if (poll) { clearInterval(poll); poll = null; } if (b.dataset.t === 'tiket') daftar(); else if (b.dataset.t === 'baru') baru(); else faq(); }; });
    if (awal && awal.judul) baru(awal); else daftar();
    tiketPost({ action: 'support_status' }).then((st) => { if (st.ok) { cache.st = st.j; setLive(!!st.j.admin_online); } });
  }
  window.__msTiket = tampilkanModalTiket;

  /* ===== MODE PEMELIHARAAN (dikendalikan developer lewat portal) ===== */
  let msMaintStaff = false, msMaintTimer = null, msMaintTick = null, msMaintOff = 0, msMaintAt = null;
  const msNow = () => Date.now() + msMaintOff; /* jam server (dikoreksi selisih jam perangkat) */
  function msMaintHapus() {
    ['ms-maint-modal', 'ms-maint'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); });
    clearTimeout(msMaintTick); msMaintTick = null; document.documentElement.style.overflow = '';
  }
  function msMaintModal(m) {
    { const ex = document.getElementById('ms-maint-modal'); if (ex) { const t = document.getElementById('ms-mm-text'); if (t) t.textContent = m.text; if (ex.nextSibling) (document.body || document.documentElement).appendChild(ex); return; } }
    const E = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ov = document.createElement('div'); ov.id = 'ms-maint-modal';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;background:radial-gradient(900px 500px at 20% 10%,rgba(99,102,241,.35),transparent 60%),radial-gradient(700px 500px at 90% 90%,rgba(6,182,212,.28),transparent 60%),rgba(8,10,24,.94);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#fff;';
    ov.innerHTML = `<style>@keyframes msmSpin{to{transform:rotate(360deg)}}@keyframes msmSpinR{to{transform:rotate(-360deg)}}@keyframes msmSheen{0%{background-position:-200% 0}100%{background-position:200% 0}}@keyframes msmIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){#ms-maint-modal *{animation:none!important}}#ms-mm-card{animation:msmIn .45s ease both}#ms-maint-modal button{min-height:48px}</style>
      <div id="ms-mm-card" role="alertdialog" aria-modal="true" aria-labelledby="ms-mm-title" style="width:min(440px,100%);text-align:center;padding:30px 24px 22px;border-radius:26px;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.18);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.2);">
        <div style="position:relative;width:96px;height:96px;margin:0 auto 18px;">
          <svg viewBox="0 0 24 24" width="96" height="96" style="position:absolute;inset:0;animation:msmSpin 9s linear infinite;filter:drop-shadow(0 6px 18px rgba(99,102,241,.7))"><path fill="#818cf8" d="M19.4 13a7.7 7.7 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.7 7.7 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .2.3.4.5.4h4c.2 0 .5-.2.5-.4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>
          <svg viewBox="0 0 24 24" width="44" height="44" style="position:absolute;right:-10px;bottom:-6px;animation:msmSpinR 6s linear infinite;filter:drop-shadow(0 4px 12px rgba(6,182,212,.7))"><path fill="#22d3ee" d="M19.4 13a7.7 7.7 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.7 7.7 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .2.3.4.5.4h4c.2 0 .5-.2.5-.4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>
        </div>
        <div style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.08em;background:rgba(251,191,36,.18);color:#fcd34d;border:1px solid rgba(251,191,36,.35);">🛠️ PEMELIHARAAN SISTEM</div>
        <h2 id="ms-mm-title" style="margin:14px 0 8px;font-size:24px;line-height:1.25;font-weight:800;">${E(m.title || 'Sedang Pemeliharaan')}</h2>
        <p id="ms-mm-text" style="margin:0 0 16px;font-size:14px;line-height:1.6;color:rgba(255,255,255,.8);">${E(m.text)}</p>
        <div id="ms-mm-eta" style="display:none;margin:0 auto 16px;padding:12px 14px;border-radius:16px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.1);">
          <div style="font-size:11px;letter-spacing:.06em;color:rgba(255,255,255,.55);margin-bottom:4px;">ESTIMASI SELESAI</div>
          <div id="ms-mm-cd" style="font-size:30px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:.04em;"></div>
          <div id="ms-mm-at" style="font-size:12px;color:rgba(255,255,255,.55);margin-top:2px;"></div>
        </div>
        <div style="height:6px;border-radius:99px;margin:0 0 18px;background:linear-gradient(90deg,rgba(255,255,255,.08) 25%,rgba(129,140,248,.9) 50%,rgba(255,255,255,.08) 75%);background-size:200% 100%;animation:msmSheen 2.2s linear infinite;"></div>
        <button id="ms-mm-recheck" type="button" style="width:100%;padding:12px 18px;border:0;border-radius:14px;font-weight:800;font-size:14px;color:#fff;cursor:pointer;background:linear-gradient(135deg,#6366f1,#06b6d4);box-shadow:0 10px 28px rgba(99,102,241,.45);">🔄 Cek Status Sekarang</button>
        <div id="ms-mm-msg" style="min-height:18px;margin-top:10px;font-size:12px;color:rgba(255,255,255,.6);"></div>
        <button id="ms-mm-staff" type="button" style="margin-top:4px;width:100%;border:1px solid rgba(255,255,255,.16);background:transparent;color:rgba(255,255,255,.75);border-radius:14px;font-weight:700;font-size:12.5px;cursor:pointer;">🔑 Masuk sebagai Admin / Developer</button>
        <div style="margin-top:14px;font-size:11px;color:rgba(255,255,255,.4);">Mindspace Studio · Data Anda aman dan tidak terpengaruh.</div>
      </div>`;
    (document.body || document.documentElement).appendChild(ov);
    document.documentElement.style.overflow = 'hidden';
    const eta = ov.querySelector('#ms-mm-eta'), cd = ov.querySelector('#ms-mm-cd');
    if (m.to) {
      const t = new Date(m.to).getTime();
      eta.style.display = 'block';
      ov.querySelector('#ms-mm-at').textContent = new Date(t).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
      const p2 = (n) => String(n).padStart(2, '0');
      const tick = () => {
        const left = t - msNow(), d = Math.max(0, Math.ceil(left / 1000));
        cd.textContent = d ? `${p2(Math.floor(d / 3600))}:${p2(Math.floor(d % 3600 / 60))}:${p2(d % 60)}` : 'Menyelesaikan…';
        if (left <= 0) { msMaintCek(); msMaintTick = setTimeout(tick, 3000); return; } /* sudah lewat: cek server berulang sampai benar-benar selesai */
        msMaintTick = setTimeout(tick, 1000 - (msNow() % 1000) + 8); /* selaras detik server, tanpa drift */
      };
      tick();
    }
    ov.querySelector('#ms-mm-recheck').onclick = async () => { const msg = ov.querySelector('#ms-mm-msg'); msg.textContent = 'Memeriksa…'; const ok = await msMaintCek(); const e2 = document.getElementById('ms-mm-msg'); if (e2) e2.textContent = ok === false ? 'Belum bisa terhubung. Coba lagi sebentar.' : 'Masih dalam pemeliharaan.'; };
    ov.querySelector('#ms-mm-staff').onclick = () => { msMaintStaff = true; msMaintHapus(); try { tampilkanToast('Silakan login. Hanya admin/developer yang dapat masuk saat pemeliharaan.', 'info'); } catch (e) {} };
  }
  function msMaintCek() {
    return new Promise((resolve) => {
      try {
        const token = dapatkanAuthToken(), headers = { 'Content-Type': 'application/json' }, t0 = Date.now();
        if (token) headers['Authorization'] = `Bearer ${token}`;
        msXhr({ method: 'POST', url: getAuthApiUrl(), headers, data: JSON.stringify({ action: 'app_notice' }), timeout: 8000,
          onload: (r) => {
            try {
              const j = JSON.parse(r.responseText) || {}, m = j.maintenance;
              if (j.server_now) msMaintOff = Number(j.server_now) - (t0 + Date.now()) / 2;
              clearTimeout(msMaintAt); if (m) { const nx = [m.from, m.to].map((x) => (x ? new Date(x).getTime() - msNow() : -1)).filter((x) => x > 0).sort((a, b) => a - b)[0]; if (nx && nx < 2147483000) msMaintAt = setTimeout(msMaintCek, nx + 400); }
              if (token && j.exempt) msMaintStaff = true;
              if (m && m.block && !j.exempt && !(msMaintStaff && !token)) { msMaintModal(m); resolve(true); return; }
              const had = document.getElementById('ms-maint-modal'); if (had) msMaintHapus();
              const old = document.getElementById('ms-maint');
              if (m && m.text && m.active !== false) {
                if (!old) { const b = document.createElement('div'); b.id = 'ms-maint'; b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483000;background:linear-gradient(90deg,#b45309,#d97706);color:#fff;padding:7px 12px;font:600 12px system-ui,sans-serif;text-align:center;box-shadow:0 2px 12px rgba(0,0,0,.3)'; b.textContent = '🛠️ ' + (m.block ? 'Mode pemeliharaan (akses admin) — ' : '') + m.text; bantuAppendKeBody(b); }
              } else if (old) old.remove();
              resolve(false);
            } catch (e) { resolve(null); }
          }, onerror() { resolve(null); }, ontimeout() { resolve(null); } });
      } catch (e) { resolve(null); }
    });
  }
  setTimeout(() => { msMaintCek(); msMaintTimer = setInterval(msMaintCek, 60000); }, 2500);

  function tampilkanModalKesehatan() {
    const overlay = buatOverlayModal('sipgn-health-modal');
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding:20px; border-radius:22px; width:480px; max-width:94vw; max-height:88vh; overflow-y:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; font-size:15px; font-weight:800;">🩺 Kesehatan Skrip</h3>
          <button id="ms-health-close" class="ms-btn ms-btn-ghost" style="width:28px; height:28px; border-radius:50%; padding:0;">✕</button>
        </div>
        <div id="ms-health-body" style="font-size:11.5px;">Memeriksa...</div>
        <div style="display:flex; gap:8px; margin-top:12px;">
          <button id="ms-health-copy" class="ms-btn ms-btn-ghost" style="flex:1; padding:8px;">📋 Salin Laporan</button>
          <button id="ms-health-rebase" class="ms-btn ms-btn-ghost" style="flex:1; padding:8px;">✔ Jadikan Acuan Halaman Ini</button>
        </div>
      </div>`;
    bantuAppendKeBody(overlay);
    overlay.querySelector('#ms-health-close').onclick = () => overlay.remove();
    const rows = [];
    const add = (st, nama, ket) => rows.push({ st, nama, ket });
    const render = () => {
      const ic = { ok: '✅', warn: '⚠️', bad: '❌' };
      overlay.querySelector('#ms-health-body').innerHTML = rows.map((r) => `<div style="display:flex; gap:8px; padding:7px 0; border-bottom:1px solid var(--ms-border);"><span>${ic[r.st]}</span><div style="flex:1;"><b>${escapeHtml(r.nama)}</b><div style="color:var(--ms-text-muted);">${escapeHtml(r.ket)}</div></div></div>`).join('');
    };
    overlay.querySelector('#ms-health-copy').onclick = () => {
      const t = ['Laporan Kesehatan Skrip v' + CURRENT_VERSION, ...rows.map((r) => `[${r.st.toUpperCase()}] ${r.nama}: ${r.ket}`)].join('\n');
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => tampilkanToast('Laporan disalin.', 'success', 1800)).catch(() => tampilkanToast('Gagal menyalin.', 'warning'));
    };
    overlay.querySelector('#ms-health-rebase').onclick = () => {
      const k = kunciHalamanSIPGN();
      if (!k) { tampilkanToast('Buka halaman Tambah Distribusi / Produksi dahulu.', 'warning'); return; }
      jadikanAcuanHalaman(k, sidikJariHalaman()); tampilkanToast('Halaman ini dijadikan acuan baru.', 'success', 2000);
    };
    // 1. versi
    add(availableUpdateRelease ? 'warn' : 'ok', 'Versi skrip', availableUpdateRelease ? `v${CURRENT_VERSION} — tersedia v${availableUpdateRelease.version}` : `v${CURRENT_VERSION} (terbaru)`);
    // 2. lisensi
    const sisa = currentDatabaseExpDate ? hitungSisaHari(currentDatabaseExpDate) : null;
    if (currentDatabaseExpDate && String(currentDatabaseExpDate).startsWith('2099')) add('ok', 'Lisensi', 'Lifetime');
    else if (sisa == null) add('warn', 'Lisensi', 'Masa aktif belum terbaca.');
    else add(sisa < 0 ? 'bad' : sisa <= 3 ? 'warn' : 'ok', 'Lisensi', sisa < 0 ? 'Kedaluwarsa' : `${sisa} hari lagi (${formatTanggalIndo(currentDatabaseExpDate)})`);
    // 3. penyimpanan
    try { localStorage.setItem('__ms_t', '1'); localStorage.removeItem('__ms_t'); add('ok', 'Penyimpanan lokal', `${dataPenugasan.length} KPM tersimpan`); } catch (e) { add('bad', 'Penyimpanan lokal', 'Tidak dapat menulis ke browser.'); }
    // 4. sinkron cloud
    add(cloudSyncState === 'error' ? 'bad' : cloudSyncState === 'synced' ? 'ok' : 'warn', 'Sinkron cloud', cloudSyncState === 'synced' ? 'Tersinkron' : cloudSyncState === 'error' ? 'Gagal — coba backup ulang' : 'Belum ada sinkron pada sesi ini');
    // 5. halaman SIPGN
    const k = kunciHalamanSIPGN();
    if (!k) add('warn', 'Halaman SIPGN', 'Buka halaman Tambah Distribusi atau Produksi untuk diperiksa.');
    else {
      const h = bandingkanHalaman(k, sidikJariHalaman());
      if (!h) add('ok', 'Halaman SIPGN', 'Acuan awal tersimpan.');
      else add(h.skor < 0.6 ? 'bad' : h.skor < 0.85 ? 'warn' : 'ok', 'Halaman SIPGN', `Kemiripan ${Math.round(h.skor * 100)}%` + (h.hilang.length ? ` • hilang: ${h.hilang.join(', ')}` : '') + (h.baru.length ? ` • baru: ${h.baru.join(', ')}` : ''));
    }
    render();
    // 6. server (asinkron)
    const t0 = performance.now();
    try {
      msXhr({ method: 'GET', url: `${getVercelApiUrl()}?action=get_release&_t=${Date.now()}`, timeout: 8000,
        onload: (r) => { add(r.status === 200 ? 'ok' : 'bad', 'Server', r.status === 200 ? `Terhubung (${Math.round(performance.now() - t0)} ms)` : `HTTP ${r.status}`); render(); },
        onerror: () => { add('bad', 'Server', 'Tidak dapat dihubungi.'); render(); },
        ontimeout: () => { add('bad', 'Server', 'Waktu habis.'); render(); } });
    } catch (e) { add('bad', 'Server', 'Permintaan gagal dibuat.'); render(); }
  }

  let dataPenugasan = muatData();
  let indexTerpilih = dataPenugasan.length > 0 ? 0 : -1;

  function pilihKPMBelumBerikutnya(tampilkanNotif = true) {
    if (dataPenugasan.length === 0) return false;
    const startIdx = indexTerpilih >= 0 ? indexTerpilih : -1;
    for (let offset = 1; offset <= dataPenugasan.length; offset++) {
      const idx = (startIdx + offset) % dataPenugasan.length;
      if (dataPenugasan[idx].statusProses === 'belum' && !sedangLibur(dataPenugasan[idx])) {
        indexTerpilih = idx;
        renderPanel();
        if (tampilkanNotif) {
          tampilkanToast(`Antrean berikutnya: <b>${escapeHtml(dataPenugasan[idx].sekolah)}</b>`, 'info');
        }
        return true;
      }
    }
    if (tampilkanNotif) {
      tampilkanToast('Semua KPM sudah diproses!', 'success');
    }
    return false;
  }

  function hitungTotalPorsi(data) {
    return (
      Number(data.porsiBesar || 0) +
      Number(data.porsiKecil || 0) +
      Number(data.porsiBalita || 0) +
      Number(data.porsiIbuMenyusui || 0) +
      Number(data.porsiIbuHamil || 0)
    );
  }

  function hitungSelisihOmpreng(data) {
    const dikirim = hitungTotalPorsi(data);
    const kembali = data.omprengKembaliAktual !== '' && data.omprengKembaliAktual !== null && data.omprengKembaliAktual !== undefined
      ? Number(data.omprengKembaliAktual)
      : null;
    const dicuci = data.omprengDicuciAktual !== '' && data.omprengDicuciAktual !== null && data.omprengDicuciAktual !== undefined
      ? Number(data.omprengDicuciAktual)
      : null;

    const selisihKembali = kembali !== null && !isNaN(kembali) ? kembali - dikirim : 0;
    const selisihCuci = dicuci !== null && !isNaN(dicuci) ? dicuci - (kembali !== null && !isNaN(kembali) ? kembali : dikirim) : 0;
    const adaSelisih = (kembali !== null && selisihKembali !== 0) || (dicuci !== null && selisihCuci !== 0);
    return { dikirim, kembali, dicuci, selisihKembali, selisihCuci, adaSelisih };
  }

  function jenisKPM(data) {
    return (data.porsiBalita || data.porsiIbuMenyusui || data.porsiIbuHamil) ? 'posyandu' : 'sekolah';
  }

  function exportCSVData() {
    const headers = [
      'sekolah', 'ritase', 'batasWaktu', 'porsiBesar', 'porsiKecil',
      'porsiBalita', 'porsiIbuMenyusui', 'porsiIbuHamil', 'namaKurir', 'platNomor',
      'jamKeberangkatan', 'jamTibaTujuan', 'jamJadwalPengambilan', 'jamOmprengKembaliSPPG', 'jamMulaiCuci',
      'omprengKembaliAktual', 'omprengDicuciAktual', 'catatanSelisih', 'statusProses'
    ];
    const rows = dataPenugasan.map((d) =>
      headers.map((h) => `"${String(d[h] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sipgn-kpm-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    catatAktivitas(`Export ${dataPenugasan.length} KPM ke CSV`, 'info');
    tampilkanToast('File CSV berhasil diunduh!', 'success');
  }

  function importCSVData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '').trim();
        const lines = text.split(/\r?\n/).filter(Boolean);
        if (lines.length < 2) throw new Error('File CSV kosong atau hanya berisi header.');

        const parseLine = (line) => {
          const result = [];
          let cur = '', inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
              if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
              else inQuotes = !inQuotes;
            } else if ((ch === ',' || ch === ';') && !inQuotes) {
              result.push(cur.trim());
              cur = '';
            } else {
              cur += ch;
            }
          }
          result.push(cur.trim());
          return result;
        };

        const headers = parseLine(lines[0]).map((h) => h.toLowerCase());
        const idxMap = (keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

        const iSekolah = idxMap(['sekolah', 'kpm', 'nama']);
        if (iSekolah === -1) throw new Error('Kolom "sekolah" atau "nama" tidak ditemukan di CSV.');

        const imported = [];
        for (let r = 1; r < lines.length; r++) {
          const cols = parseLine(lines[r]);
          const getVal = (keys, def = '') => {
            const idx = idxMap(keys);
            return idx !== -1 && cols[idx] !== undefined ? cols[idx] : def;
          };
          const namaSekolah = cols[iSekolah];
          if (!namaSekolah) continue;

          const kurirVal = getVal(['kurir', 'driver'], '');
          const platVal = getVal(['plat', 'nopol'], '');
          tambahPresetArmadaJikaBaru(kurirVal, platVal);

          imported.push({
            sekolah: namaSekolah,
            ritase: getVal(['ritase'], '1'),
            batasWaktu: getVal(['batas', 'waktu'], '10:00'),
            porsiBesar: getVal(['besar'], '0'),
            porsiKecil: getVal(['kecil'], '0'),
            porsiBalita: getVal(['balita'], ''),
            porsiIbuMenyusui: getVal(['menyusui'], ''),
            porsiIbuHamil: getVal(['hamil'], ''),
            namaKurir: kurirVal,
            platNomor: platVal,
            jamKeberangkatan: getVal(['berangkat'], ''),
            jamTibaTujuan: getVal(['tiba'], ''),
            jamJadwalPengambilan: getVal(['jadwal', 'ambil'], ''),
            jamOmprengKembaliSPPG: getVal(['kembali'], ''),
            jamMulaiCuci: getVal(['cuci'], ''),
            omprengKembaliAktual: getVal(['kembaliaktual'], ''),
            omprengDicuciAktual: getVal(['dicuciaktual'], ''),
            catatanSelisih: getVal(['catatanselisih'], ''),
            terpakai: false,
            statusProses: 'belum'
          });
        }

        if (imported.length === 0) throw new Error('Tidak ada baris KPM valid di dalam CSV.');
        dataPenugasan = [...dataPenugasan, ...imported];
        if (indexTerpilih === -1) indexTerpilih = 0;
        simpanData(dataPenugasan);
        renderPanel();
        catatAktivitas(`Import ${imported.length} KPM dari CSV`, 'success');
        tampilkanToast(`Berhasil menambahkan ${imported.length} KPM dari CSV!`, 'success');
      } catch (err) {
        tampilkanToast(`Import CSV gagal: ${err.message}`, 'error', 4000);
      }
    };
    reader.readAsText(file);
  }

  function syncBackupToDatabase(dataBackup) {
    try { if (dataBackup && typeof dataBackup === 'object' && !dataBackup.catatanHarian) dataBackup.catatanHarian = muatCatatanHarian(); } catch (e) {}
    const token = dapatkanAuthToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    msXhr({
      method: 'POST',
      url: getVercelApiUrl(),
      headers,
      data: JSON.stringify({
        action: 'save_backup',
        device_id: dapatkanDeviceID(),
        user_id: dapatkanUserIdAktif(),
        backup_data: dataBackup,
        auto_delete_days: 3
      }),
      onload: (res) => {
        let hasil = null;
        try { hasil = JSON.parse(res.responseText); } catch (e) {}
        if (res.status === 200 && hasil && hasil.success) {
          cloudSyncState = 'synced';
          tampilkanToast('Backup tersinkron ke Cloud Database!', 'success');
        } else {
          cloudSyncState = 'error';
          tampilkanToast(`Backup lokal tersimpan, cloud gagal: ${escapeHtml((hasil && hasil.error) || `HTTP ${res.status}`)}`, 'warning', 5000);
        }
      },
      onerror: () => tampilkanToast('Backup lokal tersimpan, gagal sinkron Cloud.', 'warning')
    });
  }

  function downloadBackupData() {
    const backup = {
      Application: 'SIPGN POP - Autofill',
      Version: CURRENT_VERSION,
      Developed: 'Mindspace Studio',
      dibuatPada: new Date().toISOString(),
      dataKPM: dataPenugasan,
    };
    syncBackupToDatabase(backup);
    catatAktivitas('Backup data KPM ke Cloud & JSON', 'info');

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sipgn-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function importBackupData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const isi = JSON.parse(String(reader.result || ''));
        const dataImpor = Array.isArray(isi) ? isi : isi?.dataKPM;
        if (!Array.isArray(dataImpor)) throw new Error('Format JSON tidak valid.');
        dataPenugasan = dataImpor.map((d) => lengkapiKpm(d, false));
        indexTerpilih = dataPenugasan.length > 0 ? 0 : -1;
        simpanData(dataPenugasan);
        renderPanel();
        catatAktivitas(`Restore ${dataPenugasan.length} KPM dari JSON`, 'success');
        tampilkanToast(`Berhasil import ${dataPenugasan.length} data KPM!`, 'success');
      } catch (e) {
        tampilkanToast(`Import gagal: ${e.message}`, 'error');
      }
    };
    reader.readAsText(file);
  }

  function importCloudData() {
    const token = dapatkanAuthToken();
    const headers = { 'Cache-Control': 'no-cache, no-store' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    msXhr({
      method: 'GET',
      url: `${getVercelApiUrl()}?action=get_backup&device_id=${encodeURIComponent(dapatkanDeviceID())}&_t=${Date.now()}`,
      headers,
      onload: (res) => {
        try {
          const resp = JSON.parse(res.responseText);
          const dataImpor = resp.backup_data?.dataKPM || resp.dataKPM || (Array.isArray(resp) ? resp : null);
          if (!Array.isArray(dataImpor)) throw new Error('Backup cloud kosong atau sudah kadaluarsa.');
          dataPenugasan = dataImpor.map((d) => ({
            terpakai: false,
            statusProses: d.statusProses || 'belum',
            omprengKembaliAktual: '',
            omprengDicuciAktual: '',
            catatanSelisih: '',
            ...d,
          }));
          indexTerpilih = dataPenugasan.length > 0 ? 0 : -1;
          simpanData(dataPenugasan, true);
          renderPanel();
          catatAktivitas(`Pulihkan ${dataPenugasan.length} KPM dari Cloud`, 'success');
          tampilkanToast(`Berhasil pulihkan ${dataPenugasan.length} data KPM dari Cloud!`, 'success');
        } catch (e) {
          tampilkanToast(e.message, 'error');
        }
      },
      onerror: () => tampilkanToast('Gagal menghubungi Cloud Database.', 'error')
    });
  }

  function tampilkanModalMasterArmada(onUpdated = null) {
    const overlay = buatOverlayModal('sipgn-fleet-modal');
    const renderFleetContent = () => {
      const armadaList = muatMasterArmada();
      overlay.innerHTML = `
        <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding: 22px; border-radius: 24px; width: 460px; max-width: 94vw; max-height: 86vh; overflow-y: auto; text-align: left;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; padding-bottom:10px; border-bottom:1px solid var(--ms-border);">
            <div>
              <h3 style="margin:0; font-size:15.5px; font-weight:800;">🚚 Master Database Kurir & Armada</h3>
              <div style="font-size:11px; color:var(--ms-text-muted);">Simpan preset kurir & plat nomor untuk pemilihan cepat</div>
            </div>
            <button id="ms-close-fleet-modal" class="ms-btn ms-btn-ghost" style="width:28px; height:28px; border-radius:50%; padding:0;">✕</button>
          </div>

          <div class="ms-bento" style="padding:12px; margin-bottom:14px;">
            <div style="display:grid; grid-template-columns: 1.4fr 1fr; gap:8px; margin-bottom:8px;">
              <input id="ms-new-fleet-kurir" class="ms-input" placeholder="Nama Kurir (mis. BUDI)" />
              <input id="ms-new-fleet-plat" class="ms-input" placeholder="Plat (mis. BK1234AB)" style="text-transform:uppercase;" />
            </div>
            <button id="ms-btn-add-fleet" class="ms-btn ms-btn-cyan" style="width:100%; padding:9px;">➕ Tambah ke Master Armada</button>
          </div>

          <div class="ms-scroll" style="max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:6px;">
            ${armadaList.length === 0
              ? `<div style="padding:18px; text-align:center; font-size:11.5px; color:var(--ms-text-muted);">Belum ada preset kurir tersimpan.</div>`
              : armadaList.map((a, idx) => `
                <div class="ms-bento" style="padding:9px 12px; display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-size:12px; font-weight:700; color:var(--ms-text-main);">🛵 ${escapeHtml(a.namaKurir || '-')}</div>
                    <div style="font-size:10.5px; font-family:var(--ms-font-mono); color:var(--ms-amber);">${escapeHtml(a.platNomor || '-')}</div>
                  </div>
                  <button class="ms-btn ms-btn-danger ms-del-fleet-btn" data-idx="${idx}" style="padding:4px 8px; font-size:10.5px;">🗑️</button>
                </div>
              `).join('')
            }
          </div>
        </div>
      `;

      overlay.querySelector('#ms-close-fleet-modal').onclick = () => { overlay.remove(); if (onUpdated) onUpdated(); };
      overlay.querySelector('#ms-btn-add-fleet').onclick = () => {
        const k = overlay.querySelector('#ms-new-fleet-kurir').value.trim();
        const p = overlay.querySelector('#ms-new-fleet-plat').value.trim().toUpperCase();
        if (!k && !p) { tampilkanToast('Isi nama kurir atau plat nomor.', 'warning'); return; }
        tambahPresetArmadaJikaBaru(k, p);
        tampilkanToast('Preset kurir & armada disimpan!', 'success');
        renderFleetContent();
      };
      overlay.querySelectorAll('.ms-del-fleet-btn').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.idx);
          const cur = muatMasterArmada();
          cur.splice(i, 1);
          simpanMasterArmada(cur);
          renderFleetContent();
        };
      });
    };

    renderFleetContent();
    bantuAppendKeBody(overlay);
  }

  function tampilkanModalFormKPM(dataEdit = null, indexTarget = null) {
    const overlay = buatOverlayModal('sipgn-kpm-form-modal');
    const isEdit = dataEdit !== null;
    const armadaPresets = muatMasterArmada();

    const field = (label, id, ph, val = '') => `
      <div>
        <label style="display:block; font-size:10px; font-weight:700; color:var(--ms-text-muted); margin-bottom:4px; text-transform:uppercase;">${label}</label>
        <input id="${id}" class="ms-input" placeholder="${ph}" value="${escapeHtml(val)}" />
      </div>
    `;

    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="padding: 22px; border-radius: 24px; width: 740px; max-width: 94vw; max-height: 90vh; overflow-y: auto; text-align: left;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px; padding-bottom:12px; border-bottom:1px solid var(--ms-border);">
          <div>
            <h3 style="margin:0; font-size:16px; font-weight:800;">${isEdit ? '✏️ Edit Data KPM' : '✨ Tambah Data KPM Baru'}</h3>
            <div style="font-size:11px; color:var(--ms-text-muted);">Atur detail porsi, preset kurir & armada, jadwal distribusi, atau gunakan AI Auto-Jadwal.</div>
          </div>
          <button id="ms-close-kpm-modal" class="ms-btn ms-btn-ghost" style="width:30px; height:30px; border-radius:50%; padding:0;">✕</button>
        </div>

        <div class="ms-bento" style="padding:10px 12px; margin-bottom:12px; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span style="font-size:10.5px; font-weight:700; color:var(--ms-cyan);">🚚 Preset Armada:</span>
          <select id="sipgn-select-preset-armada" class="ms-select" style="flex:1; min-width:180px; padding:7px 28px 7px 10px; font-size:11.5px;">
            <option value="">-- Pilih dari Master Kurir & Plat --</option>
            ${armadaPresets.map((a, idx) => `<option value="${idx}">${escapeHtml(a.namaKurir)} (${escapeHtml(a.platNomor)})</option>`).join('')}
          </select>
          <button type="button" id="sipgn-btn-ai-fill-schedule" class="ms-btn ms-btn-aurora" style="padding:7px 11px; font-size:10.5px;">✨ AI Isi Jam Otomatis</button>
          <button type="button" id="sipgn-btn-manage-fleet-inline" class="ms-btn ms-btn-ghost" style="padding:7px 10px; font-size:10.5px;">⚙️ Preset</button>
        </div>

        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 11px;">
          ${field('Nama Sekolah / KPM *', 'sipgn-in-sekolah', 'SMAN 1 MEDAN', dataEdit?.sekolah)}
          ${field('Ritase', 'sipgn-in-ritase', '1', dataEdit?.ritase || '1')}
          ${field('Batas Waktu (HH:MM)', 'sipgn-in-batasWaktu', '10:00', dataEdit?.batasWaktu || '10:00')}
          ${field('Nama Kurir', 'sipgn-in-namaKurir', 'BUDIAWAN SUTARJO', dataEdit?.namaKurir)}
          ${field('Plat Nomor Kendaraan', 'sipgn-in-platNomor', 'BK1234ABC', dataEdit?.platNomor)}

          ${field('Porsi Besar (Sekolah)', 'sipgn-in-porsiBesar', '0', dataEdit?.porsiBesar)}
          ${field('Porsi Kecil (Sekolah)', 'sipgn-in-porsiKecil', '0', dataEdit?.porsiKecil)}
          ${field('Porsi Balita (Posyandu)', 'sipgn-in-porsiBalita', '0', dataEdit?.porsiBalita)}
          ${field('Porsi Ibu Menyusui', 'sipgn-in-porsiIbuMenyusui', '0', dataEdit?.porsiIbuMenyusui)}
          ${field('Porsi Ibu Hamil', 'sipgn-in-porsiIbuHamil', '0', dataEdit?.porsiIbuHamil)}

          ${field('Jam Keberangkatan', 'sipgn-in-jamKeberangkatan', '10:00', dataEdit?.jamKeberangkatan)}
          ${field('Jam Tiba Tujuan', 'sipgn-in-jamTibaTujuan', '10:30', dataEdit?.jamTibaTujuan)}
          ${field('Jadwal Ambil Ompreng', 'sipgn-in-jamJadwalPengambilan', '11:00', dataEdit?.jamJadwalPengambilan)}
          ${field('Ompreng Kembali SPPG', 'sipgn-in-jamOmprengKembaliSPPG', '12:00', dataEdit?.jamOmprengKembaliSPPG)}
          ${field('Jam Mulai Pencucian', 'sipgn-in-jamMulaiCuci', '12:30', dataEdit?.jamMulaiCuci)}
        </div>

        <div class="ms-bento" style="padding:12px; margin-top:12px;">
          <div style="font-size:10.5px; font-weight:800; color:var(--ms-amber, #f59e0b); text-transform:uppercase; margin-bottom:8px;">🏖️ Libur Sekolah (tidak masuk daftar KPM selama libur)</div>
          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px;">
            <div><label style="display:block; font-size:10px; font-weight:700; color:var(--ms-text-muted); margin-bottom:4px; text-transform:uppercase;">Libur Dari</label><input id="sipgn-in-liburDari" type="date" class="ms-input" value="${escapeHtml(dataEdit?.liburDari || '')}" /></div>
            <div><label style="display:block; font-size:10px; font-weight:700; color:var(--ms-text-muted); margin-bottom:4px; text-transform:uppercase;">Libur Sampai</label><input id="sipgn-in-liburSampai" type="date" class="ms-input" value="${escapeHtml(dataEdit?.liburSampai || '')}" /></div>
          </div>
        </div>

        <div class="ms-bento" style="padding:12px; margin-top:12px; border-color:color-mix(in srgb, var(--ms-violet) 28%, transparent);">
          <div style="font-size:10.5px; font-weight:800; color:var(--ms-violet); text-transform:uppercase; margin-bottom:8px;">📊 Pelacak Selisih Ompreng (Kembali vs Dicuci)</div>
          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px;">
            ${field('Ompreng Kembali Aktual (Kosong = Sesuai Porsi)', 'sipgn-in-omprengKembaliAktual', 'Misal: 10', dataEdit?.omprengKembaliAktual)}
            ${field('Ompreng Dicuci Aktual (Kosong = Sesuai Kembali)', 'sipgn-in-omprengDicuciAktual', 'Misal: 10', dataEdit?.omprengDicuciAktual)}
            ${field('Catatan Selisih / Rusak / Tertinggal', 'sipgn-in-catatanSelisih', 'Misal: 1 tertinggal di UKS', dataEdit?.catatanSelisih)}
          </div>
        </div>

        <div style="margin-top:18px; display:flex; gap:8px;">
          <button id="ms-cancel-kpm-modal" class="ms-btn ms-btn-ghost" style="flex:1; padding:11px;">Batal</button>
          <button id="sipgn-btn-save-kpm-modal" class="ms-btn ms-btn-emerald" style="flex:2; padding:11px; font-size:12.5px;">${isEdit ? '💾 Simpan Perubahan' : '🚀 Simpan Data KPM'}</button>
        </div>
      </div>
    `;
    bantuAppendKeBody(overlay);

    const presetSel = document.getElementById('sipgn-select-preset-armada');
    presetSel.onchange = (e) => {
      if (e.target.value === '') return;
      const chosen = muatMasterArmada()[Number(e.target.value)];
      if (chosen) {
        document.getElementById('sipgn-in-namaKurir').value = chosen.namaKurir || '';
        document.getElementById('sipgn-in-platNomor').value = chosen.platNomor || '';
        tampilkanToast(`Kurir ${escapeHtml(chosen.namaKurir)} diterapkan.`, 'info', 2000);
      }
    };

    document.getElementById('sipgn-btn-ai-fill-schedule').onclick = () => {
      const batas = document.getElementById('sipgn-in-batasWaktu').value.trim() || '10:00';
      const rit = document.getElementById('sipgn-in-ritase').value.trim() || '1';
      const hasilJam = aiGenerateJadwalCerdas({ batasWaktu: batas, ritase: rit });
      document.getElementById('sipgn-in-jamKeberangkatan').value = hasilJam.jamKeberangkatan;
      document.getElementById('sipgn-in-jamTibaTujuan').value = hasilJam.jamTibaTujuan;
      document.getElementById('sipgn-in-jamJadwalPengambilan').value = hasilJam.jamJadwalPengambilan;
      document.getElementById('sipgn-in-jamOmprengKembaliSPPG').value = hasilJam.jamOmprengKembaliSPPG;
      document.getElementById('sipgn-in-jamMulaiCuci').value = hasilJam.jamMulaiCuci;
      tampilkanToast('AI menyusun 5 tahapan jam berdasarkan batas waktu & ritase!', 'success', 2400);
    };

    document.getElementById('sipgn-btn-manage-fleet-inline').onclick = () => {
      tampilkanModalMasterArmada(() => {
        const updatedList = muatMasterArmada();
        presetSel.innerHTML = `<option value="">-- Pilih dari Master Kurir & Plat --</option>` +
          updatedList.map((a, idx) => `<option value="${idx}">${escapeHtml(a.namaKurir)} (${escapeHtml(a.platNomor)})</option>`).join('');
      });
    };

    document.getElementById('ms-close-kpm-modal').onclick = () => overlay.remove();
    document.getElementById('ms-cancel-kpm-modal').onclick = () => overlay.remove();
    document.getElementById('sipgn-btn-save-kpm-modal').onclick = () => {
      const ambil = (id) => document.getElementById(id)?.value.trim() || '';
      const sekolah = ambil('sipgn-in-sekolah');
      if (!sekolah) { tampilkanToast('Nama Sekolah / KPM wajib diisi!', 'warning'); return; }
      { const ld = ambil('sipgn-in-liburDari'), ls = ambil('sipgn-in-liburSampai'); if ((ld && !ls) || (!ld && ls) || (ld && ls && ld > ls)) { tampilkanToast('Isi tanggal libur dari dan sampai dengan benar (dari ≤ sampai).', 'warning'); return; } }

      const namaKurir = ambil('sipgn-in-namaKurir');
      const platNomor = ambil('sipgn-in-platNomor');
      tambahPresetArmadaJikaBaru(namaKurir, platNomor);

      const dataForm = {
        sekolah,
        ritase: ambil('sipgn-in-ritase'),
        batasWaktu: ambil('sipgn-in-batasWaktu'),
        porsiBesar: ambil('sipgn-in-porsiBesar'),
        porsiKecil: ambil('sipgn-in-porsiKecil'),
        porsiBalita: ambil('sipgn-in-porsiBalita'),
        porsiIbuMenyusui: ambil('sipgn-in-porsiIbuMenyusui'),
        porsiIbuHamil: ambil('sipgn-in-porsiIbuHamil'),
        namaKurir,
        platNomor,
        jamKeberangkatan: ambil('sipgn-in-jamKeberangkatan'),
        jamTibaTujuan: ambil('sipgn-in-jamTibaTujuan'),
        jamJadwalPengambilan: ambil('sipgn-in-jamJadwalPengambilan'),
        jamOmprengKembaliSPPG: ambil('sipgn-in-jamOmprengKembaliSPPG'),
        jamMulaiCuci: ambil('sipgn-in-jamMulaiCuci'),
        omprengKembaliAktual: ambil('sipgn-in-omprengKembaliAktual'),
        omprengDicuciAktual: ambil('sipgn-in-omprengDicuciAktual'),
        catatanSelisih: ambil('sipgn-in-catatanSelisih'),
        liburDari: ambil('sipgn-in-liburDari'),
        liburSampai: ambil('sipgn-in-liburSampai'),
        terpakai: isEdit ? dataPenugasan[indexTarget].terpakai : false,
        statusProses: isEdit ? (dataPenugasan[indexTarget].statusProses || 'belum') : 'belum'
      };

      if (isEdit && indexTarget !== null) {
        dataPenugasan[indexTarget] = dataForm;
        indexTerpilih = indexTarget;
        catatAktivitas(`Edit data KPM: ${sekolah}`, 'info');
        tampilkanToast(`Data "${sekolah}" diperbarui!`, 'success');
      } else {
        dataPenugasan.push(dataForm);
        indexTerpilih = dataPenugasan.length - 1;
        catatAktivitas(`Tambah KPM baru: ${sekolah}`, 'success');
        tampilkanToast(`KPM "${sekolah}" ditambahkan!`, 'success');
      }

      simpanData(dataPenugasan);
      overlay.remove();
      renderPanel();
    };
  }

  /* ============================================================================
   * 9. ENGINE AUTOFILL DOM, FUZZY FALLBACK, AUTO-SUBMIT & TIME PICKER
   * ============================================================================ */
  function cekHalamanTugasBaru() {
    return location.pathname.includes('/distribution/new');
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function getRandomDelay(min = 350, max = 800) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  async function smartWait(minMs = 350, maxMs = 800) {
    const level = dapatkanTypingSpeedLevel();
    if (level === '0') { await wait(45); return; }
    const factor = level === '25' ? 0.5 : level === '75' ? 1.5 : 1.0;
    await wait(getRandomDelay(Math.floor(minMs * factor), Math.floor(maxMs * factor)));
  }

  function setNativeValue(element, value) {
    if (!element) return;
    const proto = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function setNativeValueHuman(element, value, charDelayMin = 30, charDelayMax = 70) {
    if (!element) return;
    try { element.focus(); element.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}

    const speedLevel = dapatkanTypingSpeedLevel();
    const valStr = String(value);

    if (speedLevel === '0') {
      setNativeValue(element, valStr);
      await wait(45);
      try { element.dispatchEvent(new Event('blur', { bubbles: true })); } catch (e) {}
      return;
    }

    const multiplier = speedLevel === '25' ? 0.4 : speedLevel === '75' ? 1.6 : 1.0;
    const minDelay = Math.max(10, Math.floor(charDelayMin * multiplier));
    const maxDelay = Math.max(20, Math.floor(charDelayMax * multiplier));

    const proto = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(element, '');
    else element.value = '';
    element.dispatchEvent(new Event('input', { bubbles: true }));

    let currentVal = '';
    for (let i = 0; i < valStr.length; i++) {
      const char = valStr[i];
      currentVal += char;
      const keyOpts = { key: char, char: char, keyCode: char.charCodeAt(0), bubbles: true, cancelable: true };
      element.dispatchEvent(new KeyboardEvent('keydown', keyOpts));
      element.dispatchEvent(new KeyboardEvent('keypress', keyOpts));
      if (setter) setter.call(element, currentVal);
      else element.value = currentVal;
      element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: char }));
      element.dispatchEvent(new KeyboardEvent('keyup', keyOpts));
      await wait(getRandomDelay(minDelay, maxDelay));
    }
    element.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(Math.floor(90 * multiplier));
    try { element.dispatchEvent(new Event('blur', { bubbles: true })); } catch (e) {}
  }

  async function tungguElemen(cariFn, maxTunggu = 5000, interval = 200) {
    const batas = Date.now() + maxTunggu;
    while (Date.now() < batas) {
      const hasil = cariFn();
      if (hasil) return hasil;
      await wait(interval);
    }
    return null;
  }

  function cariTombolSubmitHalamanSIPGN() {
    const kandidat = [...document.querySelectorAll('button')].filter(
      (btn) => !btn.closest('#sipgn-autofill-panel') && !btn.closest('.ms-ui-root') && btn.offsetParent !== null && !btn.disabled
    );
    return (
      kandidat.find((btn) => /^(simpan|submit|kirim|buat tugas|simpan penugasan|konfirmasi)$/i.test(btn.textContent.replace(/\s+/g, ' ').trim())) ||
      kandidat.find((btn) => btn.type === 'submit' && /simpan|kirim|submit|buat/i.test(btn.textContent))
    ) || null;
  }

  function picuAutoSubmitDenganCountdown() {
    if (!dapatkanAutoSubmit()) return;
    const targetBtn = cariTombolSubmitHalamanSIPGN();
    if (!targetBtn) {
      tampilkanToast('Auto-Submit aktif, namun tombol Simpan halaman tidak ditemukan.', 'warning');
      return;
    }

    if (activeSubmitCountdownCancel) activeSubmitCountdownCancel();

    pasangDesignSystemCSS();
    const banner = document.createElement('div');
    banner.id = 'ms-autosubmit-banner';
    banner.className = 'ms-ui-root ms-aurora-shell';
    banner.style.cssText = `
      position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
      z-index: ${dapatkanTopZIndex()}; padding: 12px 18px; border-radius: 16px;
      display: flex; align-items: center; gap: 14px; border-color: rgba(16,185,129,0.55);
    `;

    let sisaDetik = 3;
    banner.innerHTML = `
      <span style="font-size:18px;">🚀</span>
      <div style="font-size:12px;">
        <div style="font-weight:800; color:var(--ms-emerald);">Auto-Submit dalam <span id="ms-countdown-num">3</span> detik...</div>
        <div style="font-size:10.5px; color:var(--ms-text-muted);">Menekan tombol "${escapeHtml(targetBtn.textContent.trim())}" otomatis</div>
      </div>
      <button id="ms-cancel-autosubmit" class="ms-btn ms-btn-danger" style="padding:7px 12px; font-size:11px;">✕ Batalkan</button>
    `;
    bantuAppendKeBody(banner);

    let dibatalkan = false;
    const timer = setInterval(() => {
      if (dibatalkan) return;
      sisaDetik--;
      const numEl = document.getElementById('ms-countdown-num');
      if (numEl) numEl.textContent = String(Math.max(0, sisaDetik));

      if (sisaDetik <= 0) {
        clearInterval(timer);
        banner.remove();
        activeSubmitCountdownCancel = null;
        catatAktivitas(`Auto-Submit menekan: ${targetBtn.textContent.trim()}`, 'success');
        targetBtn.click();
      }
    }, 1000);

    const batalFn = () => {
      dibatalkan = true;
      clearInterval(timer);
      banner.remove();
      activeSubmitCountdownCancel = null;
      tampilkanToast('Auto-Submit dibatalkan.', 'info', 2200);
    };

    activeSubmitCountdownCancel = batalFn;
    banner.querySelector('#ms-cancel-autosubmit').onclick = batalFn;
  }

  function aturCheckboxKurirMBG() {
    const isAuto = dapatkanAutoKurirMBG();
    const semuaCheckbox = [...document.querySelectorAll('input[type="checkbox"]')].filter(
      (cb) => !cb.closest('#sipgn-autofill-panel')
    );
    const checkboxKurir = semuaCheckbox.find((cb) => {
      const parentText = (cb.closest('label') || cb.parentElement || document.body).innerText || '';
      return parentText.includes('Aplikasi Kurir MBG') || parentText.includes('Kurir MBG');
    }) || semuaCheckbox[0];

    if (checkboxKurir && checkboxKurir.checked !== isAuto) {
      checkboxKurir.checked = isAuto;
      checkboxKurir.dispatchEvent(new Event('change', { bubbles: true }));
      checkboxKurir.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return isAuto;
  }

  function setNativeSelectValue(selectEl, optionEl) {
    if (!selectEl || !optionEl) return;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
    if (setter) setter.call(selectEl, optionEl.value);
    else selectEl.value = optionEl.value;
    selectEl.dispatchEvent(new Event('input', { bubbles: true }));
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function pilihWorkOrderPalingAtas() {
    const isPlaceholderOption = (opt) => {
      if (!opt || opt.disabled) return true;
      const val = String(opt.value || '').trim();
      const txt = String(opt.textContent || '').replace(/\s+/g, ' ').trim();
      return !val || /^[-—–\s]*pilih\s*work\s*order[-—–\s]*$/i.test(txt);
    };

    const nativeSelect = await tungguElemen(() => {
      const selects = [...document.querySelectorAll('select')].filter(
        (s) => !s.closest('#sipgn-autofill-panel') && !s.closest('.ms-ui-root') && s.disabled === false
      );
      return selects.find((s) => {
        const meta = `${s.name || ''} ${s.id || ''} ${s.getAttribute('aria-label') || ''}`.toLowerCase();
        const optsText = [...s.options].map((o) => o.textContent || '').join(' ');
        return /work\s*order/i.test(meta) || /pilih\s*work\s*order|wo-/i.test(optsText);
      }) || null;
    }, 3500, 150);

    if (nativeSelect) {
      const validOptions = [...nativeSelect.options].filter((o) => !isPlaceholderOption(o));
      if (validOptions.length > 0) {
        const topOption = validOptions[0];
        try { nativeSelect.focus(); nativeSelect.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        setNativeSelectValue(nativeSelect, topOption);
        try { nativeSelect.dispatchEvent(new Event('blur', { bubbles: true })); } catch (e) {}
        catatAktivitas(`Pilih Work Order teratas: ${topOption.textContent.trim()}`, 'success');
        return true;
      }
    }

    const triggerEl = await tungguElemen(() => {
      const candidates = [...document.querySelectorAll('button, [role="combobox"], [role="button"], div')].filter((el) => {
        if (el.closest('#sipgn-autofill-panel') || el.closest('.ms-ui-root') || el.offsetParent === null) return false;
        if (el.querySelector('button, [role="combobox"], input, select')) return false;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        return /pilih\s*work\s*order/i.test(txt) && txt.length <= 80;
      });
      return candidates[0] || null;
    }, 2500, 150);

    if (!triggerEl) return false;

    await klikElemenPrecise(triggerEl);
    await wait(220);

    const topOptionEl = await tungguElemen(() => {
      const optionNodes = [...document.querySelectorAll('[role="option"], li, [role="menuitem"], div[class*="option"], button')].filter((el) => {
        if (el.closest('#sipgn-autofill-panel') || el.closest('.ms-ui-root') || el.offsetParent === null) return false;
        if (el === triggerEl || el.contains(triggerEl)) return false;
        if (el.querySelector('[role="option"], li')) return false;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 220) return false;
        if (/^[-—–\s]*pilih\s*work\s*order[-—–\s]*$/i.test(txt)) return false;
        if (/work\s*order\s*tersedia/i.test(txt)) return false;
        const ariaDisabled = el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled');
        return !ariaDisabled;
      });
      return optionNodes[0] || null;
    }, 2500, 100);

    if (!topOptionEl) return false;

    const labelWO = (topOptionEl.textContent || '').replace(/\s+/g, ' ').trim();
    await klikElemenPrecise(topOptionEl);
    catatAktivitas(`Pilih Work Order teratas: ${labelWO}`, 'success');
    return true;
  }

  async function isiLokasiKPM(namaSekolah) {
    const input = document.querySelector('input[placeholder*="Cari nama KPM"]') ||
      aiCariInputDenganFuzzy(['cari nama kpm', 'nama sekolah', 'lokasi kpm', 'tujuan kpm'], ['text', 'search']);
    if (!input) return false;
    await setNativeValueHuman(input, namaSekolah, 25, 55);
    const namaTargetLower = String(namaSekolah || '').trim().toLowerCase();
    const tombolOpsi = await tungguElemen(() => {
      const semuaBtn = [...document.querySelectorAll('button, [role="option"]')].filter(
        (btn) => !btn.closest('#sipgn-autofill-panel') && btn.offsetParent !== null
      );
      return (
        semuaBtn.find((btn) => btn.textContent.trim().toLowerCase() === namaTargetLower) ||
        semuaBtn.find((btn) => btn.textContent.toLowerCase().includes(namaTargetLower))
      );
    });
    if (!tombolOpsi) return false;
    await smartWait(300, 550);
    tombolOpsi.click();
    return true;
  }

  async function isiRitase(nilai) {
    for (let i = 0; i < 4; i++) {
      const input = document.querySelector('input[placeholder="Contoh: 1"]') ||
        aiCariInputDenganFuzzy(['ritase', 'trip pengantaran', 'urutan ritase'], ['number', 'text']);
      if (!input) { await wait(350); continue; }
      await setNativeValueHuman(input, nilai, 25, 60);
      await smartWait(250, 500);
      if (String(input.value) === String(nilai)) return true;
    }
    return false;
  }

  function isiBatasWaktu(nilai) {
    const jamValid = normalisasiFormatJam(nilai);
    if (!jamValid) return false;
    const input = document.querySelector('input[type="time"]') ||
      aiCariInputDenganFuzzy(['batas waktu', 'target waktu', 'jam batas'], ['time', 'text']);
    if (!input) return false;
    setNativeValue(input, jamValid);
    return true;
  }

  function cariInputPorsiKategori(namaKategori) {
    const judul = [...document.querySelectorAll('div, span, p, h1, h2, h3, h4, h5')].find(
      (el) => !el.closest('#sipgn-autofill-panel') && el.children.length === 0 && el.textContent.trim() === namaKategori
    );
    if (judul) {
      let kontainer = judul.parentElement;
      for (let i = 0; i < 6 && kontainer; i++) {
        const input = kontainer.querySelector('input[type="number"][placeholder="Masukkan jumlah porsi"]') || kontainer.querySelector('input[type="number"]');
        if (input) return input;
        kontainer = kontainer.parentElement;
      }
    }
    return aiCariInputDenganFuzzy([namaKategori, `jumlah ${namaKategori}`], ['number']);
  }

  async function isiPorsi(data) {
    const kategori = [
      { nama: 'Porsi Besar', nilai: data.porsiBesar },
      { nama: 'Porsi Kecil', nilai: data.porsiKecil },
      { nama: 'Balita', nilai: data.porsiBalita },
      { nama: 'Ibu Menyusui', nilai: data.porsiIbuMenyusui },
      { nama: 'Ibu Hamil', nilai: data.porsiIbuHamil },
    ];
    let terisi = 0;
    for (const k of kategori) {
      const input = cariInputPorsiKategori(k.nama);
      if (!input) continue;
      await setNativeValueHuman(input, k.nilai || '0', 25, 55);
      terisi++;
    }
    if (terisi === 0) {
      const inputs = [...document.querySelectorAll('input[type="number"]')].filter((inp) => !inp.closest('#sipgn-autofill-panel'));
      if (inputs.length >= 2) {
        await setNativeValueHuman(inputs[0], data.porsiBesar || '0', 25, 55);
        await setNativeValueHuman(inputs[1], data.porsiKecil || '0', 25, 55);
      }
    }
    return true;
  }

  /* ----------------------------------------------------------------------------
   * Pencarian input berdasarkan teks LABEL.
   * Form "Status Pengambilan" memakai placeholder "Contoh: B 9999 XYZ" untuk plat,
   * sehingga pencarian lama (placeholder/name/id) tidak menemukannya.
   * ---------------------------------------------------------------------------- */
  function cariInputDariLabel(daftarTeksLabel) {
    const inputValid = (el) =>
      el && el.tagName === 'INPUT' &&
      !el.closest('#sipgn-autofill-panel') && !el.closest('.ms-ui-root') &&
      !el.disabled && !el.readOnly && el.offsetParent !== null &&
      el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio';

    const labels = [...document.querySelectorAll('label')].filter(
      (el) => !el.closest('#sipgn-autofill-panel') && !el.closest('.ms-ui-root') && el.offsetParent !== null
    );

    for (const teks of daftarTeksLabel) {
      const target = String(teks).toLowerCase();
      const label = labels.find((el) =>
        el.textContent.replace(/\s+/g, ' ').replace(/\*/g, '').trim().toLowerCase().includes(target)
      );
      if (!label) continue;

      // 1) label[for] -> id input
      if (label.htmlFor) {
        const byFor = document.getElementById(label.htmlFor);
        if (inputValid(byFor)) return byFor;
      }

      // 2) input di dalam kontainer terdekat label
      let kontainer = label.parentElement;
      for (let d = 0; d < 2 && kontainer && kontainer !== document.body; d++) {
        const inp = [...kontainer.querySelectorAll('input')].find(inputValid);
        if (inp) return inp;
        kontainer = kontainer.parentElement;
      }
    }
    return null;
  }

  async function isiKurirDanPlat(namaKurir, platNomor) {
    const semuaInput = [...document.querySelectorAll('input')].filter(
      (inp) => !inp.closest('#sipgn-autofill-panel') && !inp.closest('.ms-ui-root') && inp.type !== 'hidden' && inp.type !== 'checkbox' && inp.offsetParent !== null
    );

    // 1) Prioritas: berdasarkan teks label
    let inputKurir = cariInputDariLabel(['nama kurir pengambil', 'nama kurir', 'nama driver', 'pengemudi']);
    let inputPlat = cariInputDariLabel(['plat kendaraan pengambil', 'plat kendaraan', 'plat nomor', 'nomor polisi', 'nopol']);

    // 2) Cadangan: placeholder / name / id
    if (!inputKurir) {
      inputKurir = semuaInput.find((inp) => {
        const s = `${inp.placeholder} ${inp.name} ${inp.id}`.toLowerCase();
        return s.includes('kurir') || s.includes('driver') || s.includes('courier');
      }) || null;
    }
    if (!inputPlat) {
      inputPlat = semuaInput.find((inp) => {
        const s = `${inp.placeholder} ${inp.name} ${inp.id}`.toLowerCase();
        return s.includes('1234') || s.includes('9999') || s.includes('xyz') ||
          s.includes('plat') || s.includes('nopol') || s.includes('kendaraan') ||
          s.includes('vehicle') || s.includes('plate');
      }) || null;
    }

    // 3) Cadangan terakhir: AI fuzzy
    if (!inputKurir) inputKurir = aiCariInputDenganFuzzy(['nama kurir', 'pengemudi', 'driver pengantar'], ['text']);
    if (!inputPlat) inputPlat = aiCariInputDenganFuzzy(['plat kendaraan', 'plat nomor', 'nomor polisi', 'nopol kendaraan'], ['text']);

    if (inputKurir && namaKurir) {
      await setNativeValueHuman(inputKurir, namaKurir, 20, 50);
      await smartWait(180, 350);
    }
    if (inputPlat && platNomor) {
      await setNativeValueHuman(inputPlat, platNomor, 20, 50);
      await smartWait(180, 350);
    } else if (!inputPlat && platNomor) {
      catatAktivitas('Kolom Plat Kendaraan tidak ditemukan di halaman ini', 'error');
      tampilkanToast('Kolom Plat Kendaraan tidak ditemukan.', 'warning', 2800);
    }
  }

  async function isiPenugasan(index) {
    if (isAutomating) return false;
    const data = dataPenugasan[index];
    if (!data) return false;

    const lanjut = await konfirmasiPreFlightJikaKonflik(data);
    if (!lanjut) return false;

    isAutomating = true;

    try {
      tampilkanToast(`Mengisi penugasan: <b>${escapeHtml(data.sekolah)}</b>...`, 'info', 2500);
      await pilihWorkOrderPalingAtas();
      await smartWait(350, 600);
      await isiLokasiKPM(data.sekolah);
      await smartWait(450, 750);
      await isiRitase(data.ritase);
      await smartWait(300, 500);
      isiBatasWaktu(data.batasWaktu);
      await smartWait(200, 400);
      await isiPorsi(data);
      await smartWait(300, 550);
      aturCheckboxKurirMBG();
      await smartWait(200, 400);
      await isiKurirDanPlat(data.namaKurir, data.platNomor);

      dataPenugasan[index].terpakai = true;
      dataPenugasan[index].statusProses = 'pengantaran';
      simpanData(dataPenugasan);
      catatAktivitas(`Isi penugasan: ${data.sekolah} (${hitungTotalPorsi(data)} porsi)`, 'success');
      renderPanel();
      tampilkanToast(`Penugasan <b>${escapeHtml(data.sekolah)}</b> selesai diisi!`, 'success');
      picuAutoSubmitDenganCountdown();
      return true;
    } finally {
      isAutomating = false;
    }
  }

  /* ----------------------------------------------------------------------------
   * [FITUR BARU] AUTO-ISI PORSI MASAL — halaman "Tambah Penugasan Produksi"
   * Langkah 2 (/cooking/new?step=2): "Jumlah Porsi per KPM".
   * Setiap KPM punya kartu sendiri berisi input angka per kategori
   * (Porsi Besar / Porsi Kecil / Balita / Ibu Menyusui / Ibu Hamil).
   * Nilai diambil dari data KPM yang cocok berdasarkan nama.
   * ---------------------------------------------------------------------------- */
  function cekHalamanPorsiMasal() {
    return location.pathname.includes('/cooking/new') && /(?:^|[?&])step=2(?:&|$)/.test(location.search);
  }

  function normNamaKPM(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  const KATEGORI_PORSI_MASAL = [
    { re: /porsi\s*besar/i, key: 'porsiBesar' },
    { re: /porsi\s*kecil/i, key: 'porsiKecil' },
    { re: /balita/i, key: 'porsiBalita' },
    { re: /menyusui|busui/i, key: 'porsiIbuMenyusui' },
    { re: /hamil|bumil/i, key: 'porsiIbuHamil' },
  ];

  function inputPorsiValid(el) {
    return el && el.tagName === 'INPUT' &&
      !el.closest('#sipgn-autofill-panel') && !el.closest('.ms-ui-root') &&
      !el.disabled && !el.readOnly && el.type !== 'hidden' &&
      el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'file' &&
      el.type !== 'search' && el.type !== 'time' && el.type !== 'date';
  }

  // Cari judul KPM (elemen daun dengan teks persis sama), lalu naik ke kartu terkecil yang punya input
  function cariKartuKPM(namaSekolah) {
    const target = normNamaKPM(namaSekolah);
    if (!target) return null;

    const kandidat = [...document.querySelectorAll('div, span, p, h1, h2, h3, h4, h5, label')].filter(
      (el) => !el.closest('.ms-ui-root') && !el.closest('#sipgn-autofill-panel') && el.children.length === 0
    );

    const judul =
      kandidat.find((el) => normNamaKPM(el.textContent) === target) ||
      kandidat.find((el) => {
        const t = normNamaKPM(el.textContent);
        return t.length >= 6 && (t.startsWith(target) || target.startsWith(t)) && Math.abs(t.length - target.length) <= 6;
      });
    if (!judul) return null;

    let el = judul.parentElement;
    while (el && el !== document.body) {
      if ([...el.querySelectorAll('input')].some(inputPorsiValid)) return el;
      el = el.parentElement;
    }
    return null;
  }

  // Tentukan kategori input dari teks baris tempat input berada
  function deteksiKategoriInputPorsi(inp, kartu) {
    let el = inp.parentElement;
    while (el && el !== kartu.parentElement) {
      const t = (el.innerText || '').replace(/\s+/g, ' ');
      const hit = KATEGORI_PORSI_MASAL.filter((k) => k.re.test(t));
      if (hit.length === 1) return hit[0].key;
      if (hit.length > 1) return null;
      if (el === kartu) break;
      el = el.parentElement;
    }
    return null;
  }

  async function isiPorsiMasalStep2(otomatis = false) {
    if (isAutomating) {
      if (!otomatis) tampilkanToast('Proses otomatisasi sedang berjalan, harap tunggu...', 'warning');
      return;
    }
    if (dataPenugasan.length === 0) {
      tampilkanToast('Belum ada data KPM untuk diisikan.', 'warning');
      return;
    }
    if (!cekHalamanPorsiMasal()) {
      tampilkanToast('Buka halaman Tambah Penugasan Produksi → Langkah 2 (Porsi dan Sampel) terlebih dahulu.', 'warning', 4200);
      return;
    }

    isAutomating = true;
    let inputTerisi = 0;
    let kpmTerisi = 0;
    const tidakCocok = [];
    const tanpaPorsi = [];

    try {
      tampilkanToast(`Mengisi porsi untuk <b>${kpmAktifList().length}</b> KPM...`, 'info', 2400);

      for (const kpm of kpmAktifList()) {
        // Beberapa kartu mungkin baru muncul saat di-scroll (lazy render): coba lagi sambil scroll
        let kartu = cariKartuKPM(kpm.sekolah);
        for (let t = 0; t < 3 && !kartu; t++) {
          window.scrollBy({ top: Math.round(window.innerHeight * 0.7), behavior: 'auto' });
          await wait(220);
          kartu = cariKartuKPM(kpm.sekolah);
        }
        if (!kartu) { tidakCocok.push(kpm.sekolah); continue; }

        const inputs = [...kartu.querySelectorAll('input')].filter(inputPorsiValid);
        let terisiDiKartu = 0;

        for (const inp of inputs) {
          let key = deteksiKategoriInputPorsi(inp, kartu);
          // Cadangan: kartu hanya punya 1 input dan 1 jenis porsi terisi
          if (!key && inputs.length === 1) {
            const terisiKeys = KATEGORI_PORSI_MASAL.map((k) => k.key).filter((k) => Number(kpm[k] || 0) > 0);
            if (terisiKeys.length === 1) key = terisiKeys[0];
          }
          if (!key) continue;

          const nilai = String(kpm[key] ?? '').trim();
          if (!nilai || !(Number(nilai) > 0)) continue; // SIPGN: minimal 1 porsi, nilai 0 dilewati

          await setNativeValueHuman(inp, nilai, 20, 45);
          inputTerisi++;
          terisiDiKartu++;
          await smartWait(60, 140);
        }

        if (terisiDiKartu > 0) kpmTerisi++;
        else tanpaPorsi.push(kpm.sekolah);
        await smartWait(80, 160);
      }
    } finally {
      isAutomating = false;
    }

    const ringkas = (arr) => escapeHtml(arr.slice(0, 3).join(', ')) + (arr.length > 3 ? ` +${arr.length - 3} lainnya` : '');
    catatAktivitas(
      `Isi porsi masal: ${kpmTerisi} KPM / ${inputTerisi} input terisi, ${tidakCocok.length} tidak ditemukan, ${tanpaPorsi.length} tanpa porsi`,
      tidakCocok.length || tanpaPorsi.length ? 'error' : 'success'
    );

    let pesan = `Selesai! <b>${kpmTerisi}</b> KPM (${inputTerisi} input) terisi.`;
    if (tidakCocok.length) pesan += `<br>Tidak ditemukan di halaman: ${ringkas(tidakCocok)}`;
    if (tanpaPorsi.length) pesan += `<br>Tidak ada porsi terisi: ${ringkas(tanpaPorsi)}`;
    tampilkanToast(pesan, tidakCocok.length || tanpaPorsi.length ? 'warning' : 'success', tidakCocok.length || tanpaPorsi.length ? 6500 : 3800);
    renderPanel();
  }

  /* Time Picker Automation */
  function teksBerisiTanggalWaktuSIPGN(teks) {
    return /\d{2}\/\d{2}\/\d{4},?\s*\d{2}[.:]\d{2}/.test(String(teks || '').replace(/\s+/g, ' ').trim());
  }

  function cariTriggerWaktuKeberangkatan(namaField = 'Waktu Keberangkatan') {
    const label = [...document.querySelectorAll('label')].find((el) => {
      if (el.closest('#sipgn-autofill-panel')) return false;
      const txt = el.textContent.replace(/\s+/g, ' ').replace('*', '').trim();
      return txt === namaField || txt.includes(namaField);
    });

    if (label) {
      let kontainer = label.parentElement;
      for (let depth = 0; depth < 3 && kontainer && kontainer !== document.body; depth++) {
        const dariFlex = [...kontainer.querySelectorAll('div.flex.w-full.cursor-pointer')].find(
          (el) => !el.closest('#sipgn-autofill-panel') && el.offsetParent !== null
        );
        if (dariFlex) return dariFlex;

        const dariTanggal = [...kontainer.querySelectorAll('div, button')].find((el) => {
          if (el.closest('#sipgn-autofill-panel') || el.offsetParent === null) return false;
          if (el.querySelector('div, button')) return false;
          const teks = el.textContent.replace(/\s+/g, ' ').trim();
          return teksBerisiTanggalWaktuSIPGN(teks) || /pilih\s*(tanggal|waktu)/i.test(teks);
        });
        if (dariTanggal) return dariTanggal.closest('div.cursor-pointer, button') || dariTanggal;

        kontainer = kontainer.parentElement;
      }
    }

    const labelCadangan = [...document.querySelectorAll('label, p, span')].find((el) => {
      if (el.closest('#sipgn-autofill-panel')) return false;
      return new RegExp(`^${namaField.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\*?$`, 'i').test(
        el.textContent.replace(/\s+/g, ' ').trim()
      );
    });
    if (labelCadangan?.parentElement) {
      const dariLabel = [...labelCadangan.parentElement.querySelectorAll('div, button')].find((el) => {
        if (el.closest('#sipgn-autofill-panel') || el.offsetParent === null) return false;
        const teks = el.textContent.replace(/\s+/g, ' ').trim();
        return teksBerisiTanggalWaktuSIPGN(teks) || /pilih\s*(tanggal|waktu)/i.test(teks);
      });
      if (dariLabel) return dariLabel;
    }

    const semuaTriggerTanggal = [...document.querySelectorAll('div.flex.w-full.cursor-pointer, button, div')].filter((el) => {
      if (el.closest('#sipgn-autofill-panel') || el.offsetParent === null) return false;
      const teks = el.textContent.replace(/\s+/g, ' ').trim();
      return teksBerisiTanggalWaktuSIPGN(teks);
    });
    if (semuaTriggerTanggal.length === 1) return semuaTriggerTanggal[0];

    return null;
  }

  function cariDialogWaktu() {
    const kolomJam = cariKolomSpinner('Jam');
    const kolomMenit = cariKolomSpinner('Menit');
    if (!kolomJam || !kolomMenit) return null;

    const dialog = kolomJam.closest('[role="dialog"], [aria-modal="true"]');
    if (dialog && !dialog.closest('#sipgn-autofill-panel')) return dialog;

    let induk = kolomJam.parentElement;
    while (induk && induk !== document.body) {
      if (induk.contains(kolomMenit)) return induk;
      induk = induk.parentElement;
    }
    return null;
  }

  async function tutupDialogWaktuJikaTerbuka() {
    const dialog = cariDialogWaktu();
    if (!dialog) return;
    const tombolTutup = [...dialog.querySelectorAll('button')].find((btn) => {
      if (btn.disabled || btn.offsetParent === null) return false;
      const teks = btn.textContent.replace(/\s+/g, ' ').trim();
      return /^(batal|tutup|cancel|close|✕|×)$/i.test(teks);
    });
    if (tombolTutup) {
      tombolTutup.click();
      await wait(250);
    } else {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(250);
    }
  }

  async function simpanPickerWaktu(jamMenitStr, namaField = 'Waktu Keberangkatan') {
    const dialog = cariDialogWaktu();
    if (!dialog) return true;

    const tombolSimpan = [...dialog.querySelectorAll('button')].find((btn) => {
      if (btn.disabled || btn.offsetParent === null) return false;
      const teks = btn.textContent.replace(/\s+/g, ' ').trim();
      return /^(simpan|terapkan|konfirmasi|selesai|ok)$/i.test(teks) ||
        /^(simpan|terapkan|konfirmasi)\b/i.test(teks);
    });
    if (!tombolSimpan) {
      await wait(150);
      const trigger = cariTriggerWaktuKeberangkatan(namaField);
      const teksTrigger = trigger ? trigger.textContent : '';
      return !!trigger && (teksTrigger.includes(jamMenitStr.replace(':', '.')) || teksTrigger.includes(jamMenitStr));
    }

    const triggerSebelum = cariTriggerWaktuKeberangkatan(namaField);
    const teksSebelum = triggerSebelum ? triggerSebelum.textContent : '';
    await smartWait(200, 400);
    tombolSimpan.click();
    await wait(350);

    const triggerSesudah = cariTriggerWaktuKeberangkatan(namaField);
    const waktuTitik = jamMenitStr.replace(':', '.');
    const berubah = triggerSesudah && (
      triggerSesudah.textContent.includes(waktuTitik) ||
      triggerSesudah.textContent.includes(jamMenitStr) ||
      triggerSesudah.textContent !== teksSebelum
    );
    return Boolean(berubah);
  }

  function cariKolomSpinner(label) {
    const labelNormal = label.toLowerCase();
    const labelEl = [...document.querySelectorAll('p, span')].find(
      (el) => !el.closest('#sipgn-autofill-panel') && el.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === labelNormal
    );
    if (!labelEl) return null;
    let kolom = labelEl.parentElement;
    while (kolom && kolom !== document.body) {
      if (kolom.querySelectorAll(':scope > button').length >= 2) return kolom;
      kolom = kolom.parentElement;
    }
    return labelEl.parentElement;
  }

  function cariTombolPanah(kolom, arah) {
    const tombol = [...kolom.querySelectorAll('button')].filter(
      (btn) => btn.offsetParent !== null && !btn.disabled
    );
    if (tombol.length < 2) return null;
    return arah === 'up' ? tombol[0] : tombol[tombol.length - 1];
  }

  function cariKontainerScrollWheel(kolom) {
    const kandidat = [...kolom.querySelectorAll('div, li, ul')].filter((el) => {
      if (el.children.length === 0) return false;
      const style = window.getComputedStyle(el);
      return (
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight
      );
    });
    return kandidat[kandidat.length - 1] || null;
  }

  function bacaNilaiAktif(kolom) {
    const semuaDiv = kolom.querySelectorAll('div');
    const aktif = [...semuaDiv].find(
      (div) =>
        String(div.className || '').includes('font-bold') &&
        String(div.className || '').includes('text-white') &&
        /^\d+$/.test(div.textContent.trim())
    );
    if (aktif) return parseInt(aktif.textContent.trim(), 10);

    const kontainer = cariKontainerScrollWheel(kolom);
    if (kontainer) {
      const rect = kontainer.getBoundingClientRect();
      const tengah = rect.top + rect.height / 2;
      let terdekat = null;
      let jarakTerdekat = Infinity;
      [...kontainer.querySelectorAll('div, li, span')].forEach((el) => {
        if (el.children.length > 0) return;
        const teks = el.textContent.trim();
        if (!/^\d+$/.test(teks)) return;
        const r = el.getBoundingClientRect();
        if (r.height <= 0) return;
        const jarak = Math.abs(r.top + r.height / 2 - tengah);
        if (jarak < jarakTerdekat) {
          jarakTerdekat = jarak;
          terdekat = el;
        }
      });
      if (terdekat) return parseInt(terdekat.textContent.trim(), 10);
    }
    return null;
  }

  function scrollKeNilai(kolom, target) {
    const kontainer = cariKontainerScrollWheel(kolom);
    if (!kontainer) return false;
    const items = [...kontainer.querySelectorAll('div, li, span')].filter((el) => {
      if (el.children.length > 0) return false;
      const teks = el.textContent.trim();
      return /^\d+$/.test(teks) && teks.length <= 2;
    });
    const targetEl = items.find((el) => parseInt(el.textContent.trim(), 10) === target);
    if (!targetEl) return false;

    const cRect = kontainer.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    const geser = tRect.top - cRect.top + tRect.height / 2 - cRect.height / 2;
    kontainer.scrollTop = Math.max(
      0,
      Math.min(kontainer.scrollTop + geser, kontainer.scrollHeight - kontainer.clientHeight)
    );
    kontainer.dispatchEvent(new Event('scroll', { bubbles: true }));
    return true;
  }

  async function tungguSpinnerSelesai(kolom, nilaiSebelum, maxTunggu = 700) {
    const batas = Date.now() + maxTunggu;
    let nilai = null;
    while (Date.now() < batas) {
      await wait(20);
      nilai = bacaNilaiAktif(kolom);
      if (nilai !== null && nilai !== nilaiSebelum) {
        await wait(30);
        const nilaiCek = bacaNilaiAktif(kolom);
        if (nilaiCek === nilai) return nilai;
      }
    }
    return nilai;
  }

  async function tungguNilaiStabil(kolom, maxTunggu = 900) {
    const batas = Date.now() + maxTunggu;
    let terakhir = null;
    while (Date.now() < batas) {
      await wait(25);
      terakhir = bacaNilaiAktif(kolom);
      if (terakhir === null) continue;
      await wait(35);
      const kedua = bacaNilaiAktif(kolom);
      if (kedua !== null && kedua === terakhir) return kedua;
    }
    return terakhir;
  }

  function cariDivNilaiExact(kolom, nilai) {
    return [...kolom.querySelectorAll('div, li, button, span')].find((el) => {
      if (el.children.length > 0) return false;
      const teks = el.textContent.trim();
      return /^\d+$/.test(teks) && parseInt(teks, 10) === nilai;
    });
  }

  async function klikElemenPrecise(el) {
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) {}
    try {
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
    } catch (e) {}
    try {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
    } catch (e) {}
    el.click();
  }

  async function setSpinnerValue(labelKolom, target, maxIterasi = 40) {
    const kolom = cariKolomSpinner(labelKolom);
    if (!kolom) return false;

    const tombolAtas = cariTombolPanah(kolom, 'up');
    const tombolBawah = cariTombolPanah(kolom, 'down');

    let nilaiSekarang = await tungguNilaiStabil(kolom);
    if (nilaiSekarang === null) return false;
    if (nilaiSekarang === target) return true;

    if (scrollKeNilai(kolom, target)) {
      nilaiSekarang = await tungguNilaiStabil(kolom);
      if (nilaiSekarang === target) return true;
    }

    const divTarget = cariDivNilaiExact(kolom, target);
    if (divTarget) {
      await klikElemenPrecise(divTarget);
      const hasilKlik = await tungguSpinnerSelesai(kolom, nilaiSekarang);
      if (hasilKlik === target) return true;
      if (hasilKlik !== null) nilaiSekarang = hasilKlik;
    }

    const putaran = labelKolom === 'Jam' ? 24 : 60;
    const langkahNaik = (target - nilaiSekarang + putaran) % putaran;
    const langkahTurun = (nilaiSekarang - target + putaran) % putaran;
    const jumlahKlik = Math.min(langkahNaik, langkahTurun);
    const tombol = langkahNaik <= langkahTurun ? tombolBawah : tombolAtas;
    if (!tombol || jumlahKlik > maxIterasi) return false;

    for (let i = 0; i < jumlahKlik; i++) {
      tombol.click();
      await wait(getRandomDelay(35, 75));
    }
    await wait(60);
    nilaiSekarang = bacaNilaiAktif(kolom);
    return nilaiSekarang === target;
  }

  async function bacaKolomStabil(label) {
    const kolom = cariKolomSpinner(label);
    return kolom ? await tungguNilaiStabil(kolom) : null;
  }

  async function aturWaktuKeberangkatan(jamMenitStr, namaField = 'Waktu Keberangkatan') {
    const jamNormal = terapkanRealTimeDanJitter(jamMenitStr);
    if (!jamNormal) return false;
    const [jamTarget, menitTarget] = jamNormal.split(':').map(Number);

    await tutupDialogWaktuJikaTerbuka();

    let kolomJam = cariKolomSpinner('Jam');
    if (!kolomJam) {
      const trigger = cariTriggerWaktuKeberangkatan(namaField);
      if (!trigger) return false;

      trigger.focus?.();
      trigger.click();
      kolomJam = await tungguElemen(() => cariKolomSpinner('Jam'), 1200, 75);
      if (!kolomJam) {
        await klikElemenPrecise(trigger);
        kolomJam = await tungguElemen(() => cariKolomSpinner('Jam'), 1900, 100);
      }
      if (!kolomJam) return false;
    }

    const triggerAktif = cariTriggerWaktuKeberangkatan(namaField);
    if (!teksBerisiTanggalWaktuSIPGN(triggerAktif?.textContent || '')) {
      const tombolSekarang = [...document.querySelectorAll('button')].find((btn) =>
        btn.offsetParent !== null && /^(sekarang|hari ini)$/i.test(btn.textContent.replace(/\s+/g, ' ').trim())
      );
      if (tombolSekarang) {
        await klikElemenPrecise(tombolSekarang);
        await wait(400);
      }
    }

    for (let percobaan = 1; percobaan <= 3; percobaan++) {
      await setSpinnerValue('Jam', jamTarget);
      await smartWait(150, 300);
      await setSpinnerValue('Menit', menitTarget);
      await smartWait(150, 300);

      const jamAkhir = await bacaKolomStabil('Jam');
      const menitAkhir = await bacaKolomStabil('Menit');

      if (jamAkhir === jamTarget && menitAkhir === menitTarget) {
        return await simpanPickerWaktu(jamNormal, namaField);
      }
      await wait(400);
    }

    await tutupDialogWaktuJikaTerbuka();
    return false;
  }

  function cariInputJumlahOmpreng(mode = 'pengambilan') {
    const labelTargetText = mode === 'pencucian' ? 'Jumlah Ompreng Dicuci' : 'Jumlah Ompreng';
    const labelEl = [...document.querySelectorAll('label')].find((el) => {
      if (el.closest('#sipgn-autofill-panel')) return false;
      const txt = el.textContent.replace(/\s+/g, ' ').replace('*', '').trim();
      return txt === labelTargetText || (mode === 'pencucian' ? txt.includes('Dicuci') : txt.includes('Jumlah Ompreng') && !txt.includes('Dicuci'));
    });

    if (labelEl) {
      let kontainer = labelEl.parentElement;
      for (let d = 0; d < 3 && kontainer && kontainer !== document.body; d++) {
        const inp = [...kontainer.querySelectorAll('input')].find(
          (el) => !el.closest('#sipgn-autofill-panel') && !el.disabled && !el.readOnly && el.offsetParent !== null && el.type !== 'hidden' && el.type !== 'checkbox'
        );
        if (inp) return inp;
        kontainer = kontainer.parentElement;
      }
    }

    if (mode === 'pencucian') {
      const inpPh = document.querySelector('input[placeholder="Contoh: 25"]');
      if (inpPh && !inpPh.closest('#sipgn-autofill-panel') && inpPh.offsetParent !== null) return inpPh;
    }

    return aiCariInputDenganFuzzy(mode === 'pencucian' ? ['jumlah ompreng dicuci', 'ompreng cuci'] : ['jumlah ompreng', 'total ompreng'], ['number', 'text']);
  }

  async function isiPengambilanOmpreng(index) {
    if (isAutomating) return false;
    const data = dataPenugasan[index];
    if (!data) return false;
    isAutomating = true;

    try {
      aturCheckboxKurirMBG();
      await smartWait(200, 400);
      const selisihInfo = hitungSelisihOmpreng(data);
      const jumlahOmpreng = selisihInfo.kembali !== null && !isNaN(selisihInfo.kembali)
        ? selisihInfo.kembali
        : selisihInfo.dikirim;
      const inputJumlah = cariInputJumlahOmpreng('pengambilan');
      if (inputJumlah) await setNativeValueHuman(inputJumlah, String(jumlahOmpreng), 30, 65);
      await isiKurirDanPlat(data.namaKurir, data.platNomor);
      const hasil = await aturWaktuKeberangkatan(data.jamJadwalPengambilan, 'Waktu Dijadwalkan Pengambilan');
      if (hasil) {
        dataPenugasan[index].statusProses = 'pengembalian';
        simpanData(dataPenugasan);
        catatAktivitas(`Isi pengambilan ompreng (${jumlahOmpreng}): ${data.sekolah}`, 'success');
        renderPanel();
        picuAutoSubmitDenganCountdown();
      }
      return hasil;
    } finally {
      isAutomating = false;
    }
  }

  async function isiMulaiPencucian(index) {
    if (isAutomating) return false;
    const data = dataPenugasan[index];
    if (!data) return false;
    isAutomating = true;

    try {
      const selisihInfo = hitungSelisihOmpreng(data);
      const jumlahCuci = selisihInfo.dicuci !== null && !isNaN(selisihInfo.dicuci)
        ? selisihInfo.dicuci
        : (selisihInfo.kembali !== null && !isNaN(selisihInfo.kembali) ? selisihInfo.kembali : selisihInfo.dikirim);
      const inputJumlah = cariInputJumlahOmpreng('pencucian');
      if (inputJumlah) await setNativeValueHuman(inputJumlah, String(jumlahCuci), 30, 65);
      const hasil = await aturWaktuKeberangkatan(data.jamMulaiCuci, 'Waktu Mulai Cuci');
      if (hasil) {
        dataPenugasan[index].statusProses = 'pencucian';
        simpanData(dataPenugasan);
        catatAktivitas(`Isi mulai pencucian (${jumlahCuci}): ${data.sekolah}`, 'success');
        renderPanel();
        picuAutoSubmitDenganCountdown();
      }
      return hasil;
    } finally {
      isAutomating = false;
    }
  }

  async function jalankanAutoSequenceHalaman() {
    if (isAutomating) {
      tampilkanToast('Proses otomatisasi sedang berjalan, harap tunggu...', 'warning');
      return;
    }

    // Halaman Langkah 2 (porsi masal) punya alur sendiri
    if (cekHalamanPorsiMasal()) {
      await isiPorsiMasalStep2();
      return;
    }

    const kpmAktif = indexTerpilih >= 0 ? dataPenugasan[indexTerpilih] : null;
    if (!kpmAktif) { tampilkanToast('Pilih data KPM terlebih dahulu.', 'warning'); return; }

    const lanjut = await konfirmasiPreFlightJikaKonflik(kpmAktif);
    if (!lanjut) return;

    const cekLabel = (kata) => [...document.querySelectorAll('label')].some((el) => !el.closest('#sipgn-autofill-panel') && el.offsetParent !== null && el.textContent.includes(kata));
    let langkahDijalankan = 0;

    if (cekHalamanTugasBaru()) {
      const ok = await isiPenugasan(indexTerpilih);
      if (ok) langkahDijalankan++;
    }
    if (cekLabel('Waktu Keberangkatan')) {
      const ok = await aturWaktuKeberangkatan(kpmAktif.jamKeberangkatan, 'Waktu Keberangkatan');
      if (ok) { kpmAktif.statusProses = 'pengantaran'; simpanData(dataPenugasan); langkahDijalankan++; }
    }
    if (cekLabel('Waktu Diterima di Tujuan')) {
      const ok = await aturWaktuKeberangkatan(kpmAktif.jamTibaTujuan, 'Waktu Diterima di Tujuan');
      if (ok) langkahDijalankan++;
    }
    if (cekLabel('Waktu Ompreng Kembali di SPPG')) {
      const ok = await aturWaktuKeberangkatan(kpmAktif.jamOmprengKembaliSPPG, 'Waktu Ompreng Kembali di SPPG');
      if (ok) { kpmAktif.statusProses = 'pengembalian'; simpanData(dataPenugasan); langkahDijalankan++; }
    }
    if ((cekLabel('Jumlah Ompreng') || cekLabel('Waktu Dijadwalkan Pengambilan')) && !cekLabel('Dicuci') && !cekLabel('Waktu Keberangkatan')) {
      const ok = await isiPengambilanOmpreng(indexTerpilih);
      if (ok) langkahDijalankan++;
    }
    if (cekLabel('Jumlah Ompreng Dicuci') || cekLabel('Waktu Mulai Cuci')) {
      const ok = await isiMulaiPencucian(indexTerpilih);
      if (ok) langkahDijalankan++;
    }

    if (langkahDijalankan > 0) {
      catatAktivitas(`Auto-Sequence menjalankan ${langkahDijalankan} aksi`, 'success');
      tampilkanToast(`Auto-Sequence selesai (${langkahDijalankan} aksi dieksekusi)!`, 'success');
      renderPanel();
      if (!cekHalamanTugasBaru()) picuAutoSubmitDenganCountdown();
    } else {
      tampilkanToast('Tidak ada formulir aktif atau jadwal jam belum diisi pada KPM ini.', 'warning');
    }
  }

  /* ============================================================================
   * 10. ULTRA-PREMIUM BENTO WORKSPACE RENDERER (v2.0.2)
   * ============================================================================ */
  /* ============================================================================
   * 9B. LAPISAN TAMPILAN & FITUR PREMIUM (v2.1.0)
   * ============================================================================ */
  const UI_PREF_KEY = 'sipgn_ui_pref_v1';
  const TEMPLATE_KEY = 'sipgn_schedule_templates_v1';
  const REMINDER_SEEN_KEY = 'sipgn_reminder_seen_v1';
  let kpmViewMode = 'daftar'; // 'daftar' | 'linimasa' | 'ritase' | 'kurir'
  let mobileMoreOpen = false;
  let reminderTimer = null;

  const ICONS = {
    bolt: 'M13 2 4 14h7l-1 8 9-12h-7z', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    spark: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
    search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4', log: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
    min: 'M5 12h14', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18'
  };
  const ikonSVG = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

  function bacaStore(key, fallback) {
    try {
      const raw = secureGetGM(key, '');
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function tulisStore(key, value) { secureSetGM(key, JSON.stringify(value)); }

  function dapatkanUiPref() {
    return { tema: 'terang', aksen: 'ungu', padat: false, remind: true, menit: 15, bunyi: true, getar: false, ...bacaStore(UI_PREF_KEY, {}) };
  }
  function simpanUiPref(patch) {
    tulisStore(UI_PREF_KEY, { ...dapatkanUiPref(), ...patch });
    terapkanTema();
  }
  function terapkanTema() {
    const p = dapatkanUiPref();
    const gelap = p.tema === 'gelap' || (p.tema === 'otomatis' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-ms-theme', gelap ? 'dark' : 'light');
    document.documentElement.setAttribute('data-ms-accent', p.aksen);
  }

  function hitungRingkasan() {
    const jumlah = (k) => kpmAktifList().reduce((a, d) => a + Number(d[k] || 0), 0);
    const total = kpmAktifList().reduce((a, d) => a + hitungTotalPorsi(d), 0);
    const besar = jumlah('porsiBesar');
    const kecil = jumlah('porsiKecil');
    return { total, besar, kecil, lain: total - besar - kecil };
  }

  function menitMenujuBatas(d) {
    const m = String(d.batasWaktu || '').match(/^(\d{1,2})[:.](\d{2})/);
    if (!m) return null;
    const now = new Date();
    return Number(m[1]) * 60 + Number(m[2]) - (now.getHours() * 60 + now.getMinutes());
  }
  function teksSisaWaktu(menit) {
    const a = Math.abs(menit);
    const t = a >= 60 ? `${Math.floor(a / 60)} jam ${a % 60} mnt` : `${a} mnt`;
    return menit < 0 ? `lewat ${t}` : `${t} lagi`;
  }

  function buatModalFitur(id, judul, sub, isiHtml) {
    const overlay = buatOverlayModal(id);
    overlay.innerHTML = `
      <div class="ms-aurora-shell ms-modal-box ms-scroll" style="width:430px; max-width:94vw; max-height:90vh; overflow-y:auto; border-radius:28px; padding:20px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:14px;">
          <div><div style="font-size:18px; font-weight:800;">${judul}</div><div style="font-size:11.5px; color:var(--ms-text-muted);">${sub}</div></div>
          <button class="ms-btn ms-btn-ghost ms-fitur-tutup" style="width:34px; height:34px; padding:0;" aria-label="Tutup">${ikonSVG('close')}</button>
        </div>
        ${isiHtml}
      </div>`;
    overlay.querySelector('.ms-fitur-tutup').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
    bantuAppendKeBody(overlay);
    return overlay;
  }

  /* --- Pengingat batas waktu (hanya KPM berstatus "belum") --- */
  function daftarPengingat() {
    return dataPenugasan
      .map((d, idx) => ({ d, idx, menit: menitMenujuBatas(d) }))
      .filter((x) => (x.d.statusProses || 'belum') === 'belum' && x.menit !== null && x.menit <= dapatkanUiPref().menit)
      .sort((a, b) => a.menit - b.menit);
  }
  function bunyikanPengingat() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ac = new Ctx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      gain.gain.value = 0.08;
      osc.frequency.value = 880;
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(); osc.stop(ac.currentTime + 0.25);
      osc.onended = () => ac.close();
    } catch (e) {}
  }
  function periksaPengingat() {
    const p = dapatkanUiPref();
    if (!p.remind || !isScriptInitialized) return;
    const hari = new Date().toDateString();
    let seen = bacaStore(REMINDER_SEEN_KEY, {});
    if (seen.hari !== hari) seen = { hari, list: [] };
    const baru = daftarPengingat().filter((x) => !seen.list.includes(`${x.d.sekolah}|${x.d.batasWaktu}`));
    if (!baru.length) return;
    baru.forEach((x) => seen.list.push(`${x.d.sekolah}|${x.d.batasWaktu}`));
    tulisStore(REMINDER_SEEN_KEY, seen);
    const first = baru[0];
    tampilkanToast(`<b>${escapeHtml(first.d.sekolah)}</b>: batas ${escapeHtml(first.d.batasWaktu)} (${teksSisaWaktu(first.menit)})${baru.length > 1 ? `, +${baru.length - 1} lainnya` : ''}`, 'warning', 6000);
    if (p.bunyi) bunyikanPengingat();
    if (p.getar && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function mulaiPengingat() {
    if (reminderTimer) clearInterval(reminderTimer);
    reminderTimer = setInterval(periksaPengingat, 30000);
    setTimeout(periksaPengingat, 2500);
  }
  function tampilkanModalPengingat() {
    const p = dapatkanUiPref();
    const list = daftarPengingat();
    const tog = (key, label) => `<button class="ms-btn ms-rm-tog" data-k="${key}" style="width:100%; justify-content:space-between; padding:10px 12px;"><span>${label}</span><b class="ms-sw" data-on="${p[key] ? 1 : 0}">${p[key] ? 'ON' : 'OFF'}</b></button>`;
    const overlay = buatModalFitur('sipgn-reminder-modal', 'Pengingat', `${list.length} KPM perlu perhatian`, `
      ${list.map((x) => `
        <div class="ms-bento" style="padding:12px 14px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px; border-left:4px solid ${x.menit < 0 ? 'var(--ms-rose)' : 'var(--ms-amber)'};">
          <div><b style="font-size:12.5px;">${escapeHtml(x.d.sekolah)}</b><div style="font-size:11px; color:var(--ms-text-muted);">Batas ${escapeHtml(x.d.batasWaktu)} • ${teksSisaWaktu(x.menit)}</div></div>
          <button class="ms-btn ms-rm-open" data-i="${x.idx}" style="padding:7px 12px;">Buka</button>
        </div>`).join('') || '<div class="ms-bento" style="padding:18px; text-align:center; font-size:12px; margin-bottom:8px;">Tidak ada batas waktu yang mendesak.</div>'}
      <div style="display:flex; flex-direction:column; gap:6px; margin-top:10px;">
        ${tog('remind', 'Aktifkan pengingat')}${tog('bunyi', 'Bunyi notifikasi')}${tog('getar', 'Getar di handphone')}
        <div class="ms-seg">${[5, 15, 30, 60].map((m) => `<button data-m="${m}" class="${p.menit === m ? 'on' : ''}">${m} mnt</button>`).join('')}</div>
      </div>`);
    overlay.querySelectorAll('.ms-rm-open').forEach((b) => { b.onclick = () => { indexTerpilih = Number(b.dataset.i); activeTab = 'aksi'; overlay.remove(); renderPanel(); }; });
    overlay.querySelectorAll('.ms-rm-tog').forEach((b) => { b.onclick = () => { simpanUiPref({ [b.dataset.k]: !p[b.dataset.k] }); tampilkanModalPengingat(); }; });
    overlay.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { simpanUiPref({ menit: Number(b.dataset.m) }); tampilkanModalPengingat(); }; });
  }

  /* --- Laporan harian --- */
  const LABEL_STATUS = { belum: 'Belum', pengantaran: 'Antar', pengembalian: 'Ambil', pencucian: 'Cuci' };
  function susunLaporanHarian() {
    const r = hitungRingkasan();
    const tgl = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const baris = kpmAktifList().map((d) => `• ${d.sekolah}: ${hitungTotalPorsi(d)} porsi - ${LABEL_STATUS[d.statusProses || 'belum']}`);
    const selisih = kpmAktifList().filter((d) => hitungSelisihOmpreng(d).adaSelisih).length;
    const catHariIni = ambilCatatanHari();
    return [
      `*Rekap ${dapatkanNamaSPPG() || 'SPPG'}*`, tgl, '', ...baris, '',
      `Total porsi: ${r.total}`, `Porsi besar: ${r.besar}`, `Porsi kecil: ${r.kecil}`,
      ...(r.lain ? [`Balita/Bumil/Busui: ${r.lain}`] : []),
      `Total KPM: ${kpmAktifList().length}`, `KPM dengan selisih ompreng: ${selisih}`,
      ...(catHariIni ? ['', `Catatan: ${catHariIni}`] : [])
    ].join('\n');
  }
  function tampilkanModalLaporanHarian() {
    const teks = susunLaporanHarian();
    const overlay = buatModalFitur('sipgn-report-modal', 'Laporan Harian', 'Siap disalin atau dikirim', `
      <textarea class="ms-textarea" rows="13" style="resize:vertical; line-height:1.6;">${escapeHtml(teks)}</textarea>
      <button class="ms-btn ms-btn-ghost ms-rp-copy" style="width:100%; padding:12px; margin-top:10px;">Salin teks</button>
      <button class="ms-btn ms-btn-aurora ms-rp-wa" style="width:100%; padding:14px; margin-top:8px;">Kirim ke WhatsApp</button>`);
    const area = overlay.querySelector('textarea');
    overlay.querySelector('.ms-rp-copy').onclick = () => {
      navigator.clipboard.writeText(area.value).then(() => tampilkanToast('Laporan disalin!', 'success'), () => tampilkanToast('Gagal menyalin. Salin manual dari kotak teks.', 'error'));
    };
    overlay.querySelector('.ms-rp-wa').onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent(area.value)}`, '_blank', 'noopener');
  }

  /* --- Rekap ompreng --- */
  function eksporRekapOmpreng() {
    const q = (v) => {
      let s = String(v ?? '');
      if (/^[=+@]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = [['KPM', 'Dikirim', 'Kembali', 'Dicuci', 'Selisih Kembali', 'Catatan']];
    dataPenugasan.forEach((d) => {
      const s = hitungSelisihOmpreng(d);
      rows.push([d.sekolah, s.dikirim, s.kembali ?? '', s.dicuci ?? '', s.kembali === null ? '' : s.selisihKembali, d.catatanSelisih || '']);
    });
    const url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-ompreng-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function tampilkanModalRekapOmpreng() {
    let kurang = 0;
    const baris = dataPenugasan.map((d, i) => {
      const s = hitungSelisihOmpreng(d);
      if (s.kembali !== null && s.selisihKembali < 0) kurang += -s.selisihKembali;
      const hasil = s.kembali === null ? '-' : s.selisihKembali === 0 ? '✓' : `${s.selisihKembali > 0 ? '+' : ''}${s.selisihKembali}`;
      return `<button class="ms-btn ms-om-row" data-i="${i}" style="width:100%; display:grid; grid-template-columns:1fr 48px 56px 48px; padding:10px; margin-bottom:4px; text-align:right;">
        <span style="text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(d.sekolah)}</span><span>${s.dikirim}</span><span>${s.kembali ?? '-'}</span>
        <b style="color:${s.kembali !== null && s.selisihKembali ? 'var(--ms-rose)' : 'var(--ms-emerald)'};">${hasil}</b></button>`;
    }).join('');
    const overlay = buatModalFitur('sipgn-ompreng-modal', 'Rekap Ompreng', 'Ketuk baris untuk mengisi data kembali & catatan', `
      <div class="ms-bento" style="padding:14px; margin-bottom:10px;"><div style="font-size:11px; color:var(--ms-text-muted);">Belum kembali</div><div style="font-size:28px; font-weight:800; color:${kurang ? 'var(--ms-rose)' : 'var(--ms-emerald)'};">${kurang} ompreng</div></div>
      <div style="display:grid; grid-template-columns:1fr 48px 56px 48px; padding:0 11px 6px; font-size:10px; color:var(--ms-text-muted); text-align:right;"><span style="text-align:left;">KPM</span><span>Kirim</span><span>Kembali</span><span>Selisih</span></div>
      ${baris}
      <button class="ms-btn ms-btn-aurora ms-om-export" style="width:100%; padding:13px; margin-top:8px;">Ekspor rekap (CSV)</button>`);
    overlay.querySelectorAll('.ms-om-row').forEach((b) => { b.onclick = () => { const i = Number(b.dataset.i); overlay.remove(); tampilkanModalFormKPM(dataPenugasan[i], i); }; });
    overlay.querySelector('.ms-om-export').onclick = eksporRekapOmpreng;
  }

  /* --- Template jadwal --- */
  function tampilkanModalTemplate() {
    const list = bacaStore(TEMPLATE_KEY, []);
    const overlay = buatModalFitur('sipgn-template-modal', 'Template Jadwal', 'Siapkan daftar harian dalam satu ketuk', `
      ${list.map((t, i) => `
        <div class="ms-bento" style="padding:12px 14px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div style="min-width:0;"><b style="font-size:12.5px;">${escapeHtml(t.nama)}</b><div style="font-size:11px; color:var(--ms-text-muted);">${t.data.length} KPM • ${t.data.reduce((a, d) => a + hitungTotalPorsi(d), 0)} porsi</div></div>
          <div style="display:flex; gap:5px;"><button class="ms-btn ms-tp-use" data-i="${i}" style="padding:7px 12px;">Pakai</button><button class="ms-btn ms-btn-danger ms-tp-del" data-i="${i}" style="padding:7px 10px;">Hapus</button></div>
        </div>`).join('') || '<div class="ms-bento" style="padding:18px; text-align:center; font-size:12px; margin-bottom:8px;">Belum ada template.</div>'}
      <input class="ms-input ms-tp-name" placeholder="Nama template, mis. Senin - Kamis" maxlength="40" style="margin-top:6px;">
      <button class="ms-btn ms-btn-aurora ms-tp-save" style="width:100%; padding:13px; margin-top:8px;">Simpan daftar hari ini sebagai template</button>`);
    overlay.querySelector('.ms-tp-save').onclick = () => {
      const nama = overlay.querySelector('.ms-tp-name').value.trim();
      if (!nama || !dataPenugasan.length) { tampilkanToast('Isi nama template dan pastikan daftar KPM tidak kosong.', 'warning'); return; }
      const next = list.filter((t) => t.nama !== nama);
      next.push({ nama, data: JSON.parse(JSON.stringify(dataPenugasan)) });
      tulisStore(TEMPLATE_KEY, next);
      tampilkanToast('Template disimpan.', 'success');
      tampilkanModalTemplate();
    };
    overlay.querySelectorAll('.ms-tp-del').forEach((b) => { b.onclick = () => { list.splice(Number(b.dataset.i), 1); tulisStore(TEMPLATE_KEY, list); tampilkanModalTemplate(); }; });
    overlay.querySelectorAll('.ms-tp-use').forEach((b) => {
      b.onclick = () => {
        const t = list[Number(b.dataset.i)];
        overlay.remove();
        tampilkanModalKonfirmasiModern('Pakai template?', `Daftar KPM saat ini akan diganti dengan <b>${escapeHtml(t.nama)}</b>.`, () => {
          dataPenugasan = t.data.map((d) => ({ ...d, statusProses: 'belum', terpakai: false, omprengKembaliAktual: '', omprengDicuciAktual: '', catatanSelisih: '' }));
          indexTerpilih = dataPenugasan.length ? 0 : -1;
          inlineEditIdx = null;
          simpanData(dataPenugasan);
          catatAktivitas(`Memakai template ${t.nama}`, 'success');
          renderPanel();
        });
      };
    });
  }

  /* --- Akun: voucher & keluar (memakai fungsi lisensi yang sudah ada) --- */
  function keluarTanpaKonfirmasi() {
    hapusAuthSession();
    isScriptInitialized = false;
    if (intervalMonitorLisensi) clearInterval(intervalMonitorLisensi);
    if (reminderTimer) clearInterval(reminderTimer);
    ['sipgn-autofill-panel', 'sipgn-fab-trigger', 'sipgn-fab-info', 'sipgn-mobile-backdrop'].forEach((id) => document.getElementById(id)?.remove());
    inialisasiSistem();
  }
  function keluarDariAkun() {
    tampilkanModalKonfirmasiModern('Keluar dari akun?', 'Anda perlu login lagi untuk memakai skrip.', keluarTanpaKonfirmasi);
  }
  async function klaimVoucherDariPanel(input, btn) {
    const kode = input.value.trim().toUpperCase();
    if (!kode) { tampilkanToast('Masukkan kode voucher.', 'warning'); return; }
    btn.disabled = true; btn.textContent = '...';
    try {
      const res = await klaimVoucherVercel(kode);
      if (res.success) { eksekusiSuksesPembayaran(0, dapatkanDeviceID(), res.exp_date); return; }
      tampilkanToast(escapeHtml(res.error || 'Voucher tidak valid.'), 'error');
    } catch (e) {
      tampilkanToast('Gagal menghubungi server.', 'error');
    }
    btn.disabled = false; btn.textContent = 'Klaim';
  }

  /* --- Animasi: hanya saat panel dibuka / tab berganti, bukan setiap render ulang --- */
  let aksiStickyEl = null;
  let tabTeranimasi = null;
  let saklarDiklik = null;
  function animasikanPanel(panel, content, baruDibuka, mobileMode) {
    if (saklarDiklik) {
      panel.querySelector(`#${saklarDiklik} .ms-sw`)?.classList.add('ms-flip');
      saklarDiklik = null;
    }
    const gantiTab = tabTeranimasi !== activeTab;
    tabTeranimasi = activeTab;
    if (baruDibuka) panel.classList.add(mobileMode ? 'ms-open-sheet' : 'ms-open');
    if (!baruDibuka && !gantiTab) return;
    content.classList.add('ms-stagger');
    panel.querySelector('.ms-bar-fill') && hitungNaik(panel.querySelectorAll('[data-angka]'));
  }
  function hitungNaik(elemen) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    elemen.forEach((el) => {
      const target = Number(el.dataset.angka) || 0;
      let mulai = null;
      const langkah = (t) => {
        if (mulai === null) mulai = t;
        const p = Math.min(1, (t - mulai) / 800);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('id-ID');
        if (p < 1 && el.isConnected) requestAnimationFrame(langkah);
      };
      requestAnimationFrame(langkah);
    });
  }
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest?.('.ms-ui-root.ms-btn, .ms-ui-root .ms-btn');
    if (!btn || btn.disabled) return;
    if (btn.id && btn.querySelector('.ms-sw')) saklarDiklik = btn.id;
    const r = btn.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2;
    const riak = document.createElement('span');
    riak.className = 'ms-ripple';
    riak.style.cssText = `width:${d}px; height:${d}px; left:${e.clientX - r.left - d / 2}px; top:${e.clientY - r.top - d / 2}px;`;
    btn.appendChild(riak);
    setTimeout(() => riak.remove(), 600);
  }, true);

  function htmlLangkah(aktif) {
    return `<div style="display:flex; gap:6px; margin-bottom:18px; text-align:left;">${['Masuk', 'Tautkan', 'Aktif'].map((t, i) => `
      <div style="flex:1; font-size:10.5px; font-weight:700; color:${i <= aktif ? 'var(--ms-cyan)' : 'var(--ms-text-muted)'};"><div style="height:5px; border-radius:9px; margin-bottom:5px; background:${i <= aktif ? 'var(--ms-cyan)' : 'var(--ms-soft)'};"></div>${i + 1}. ${t}</div>`).join('')}</div>`;
  }

  function buatSVGProgressRing(persen, ukuran = 48, stroke = 4.5) {
    const r = (ukuran - stroke) / 2;
    const keliling = 2 * Math.PI * r;
    const offset = keliling - (persen / 100) * keliling;
    return `
      <svg width="${ukuran}" height="${ukuran}" style="transform: rotate(-90deg); flex-shrink:0;">
        <defs>
          <linearGradient id="msRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="50%" stop-color="#818cf8" />
            <stop offset="100%" stop-color="#10b981" />
          </linearGradient>
        </defs>
        <circle cx="${ukuran / 2}" cy="${ukuran / 2}" r="${r}" stroke="var(--ms-border)" stroke-width="${stroke}" fill="transparent" />
        <circle cx="${ukuran / 2}" cy="${ukuran / 2}" r="${r}" stroke="url(#msRingGrad)" stroke-width="${stroke}" fill="transparent"
              stroke-dasharray="${keliling}" stroke-dashoffset="${offset}" stroke-linecap="round" style="transition: stroke-dashoffset 0.45s cubic-bezier(0.16, 1, 0.3, 1);" />
      </svg>
    `;
  }

  function renderPanel() {
    try {
      pasangDesignSystemCSS();
      const panelLama = document.getElementById('sipgn-autofill-panel');
      const scrollLama = panelLama ? panelLama.scrollTop : 0;
      setTimeout(() => {
        const p = document.getElementById('sipgn-autofill-panel');
        if (p && scrollLama) p.scrollTop = scrollLama;
      }, 0);
      ['sipgn-autofill-panel', 'sipgn-fab-trigger', 'sipgn-fab-info', 'sipgn-mobile-backdrop'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.remove();
      });

      const mobileMode = isMobileDevice();
      const totalPengantaran = dataPenugasan.filter((d) => d.statusProses === 'pengantaran').length;
      const totalPengembalian = dataPenugasan.filter((d) => d.statusProses === 'pengembalian').length;
      const totalPencucian = dataPenugasan.filter((d) => d.statusProses === 'pencucian').length;

      if (mobileMode && !mobilePanelOpen) {
        const fab = document.createElement('button');
        fab.id = 'sipgn-fab-trigger';
        fab.className = 'ms-ui-root ms-btn ms-btn-aurora';
        fab.innerHTML = `${ikonSVG('bolt', 26)}`;
        fab.style.cssText = `
          position: fixed; right: 18px; bottom: calc(env(safe-area-inset-bottom, 0px) + 20px);
          width: 58px; height: 58px; border-radius: 50%; z-index: 2147483645;
          box-shadow: 0 12px 30px rgba(99, 102, 241, 0.72), 0 0 0 2px color-mix(in srgb, var(--ms-cyan) 45%, transparent);
        `;
        fab.onclick = () => { mobilePanelOpen = true; renderPanel(); };
        bantuAppendKeBody(fab);
        const aktif = dataPenugasan[indexTerpilih];
        if (aktif) {
          const info = document.createElement('button');
          info.id = 'sipgn-fab-info';
          info.className = 'ms-ui-root ms-btn ms-btn-ghost';
          const sisa = menitMenujuBatas(aktif);
          info.style.cssText = 'position:fixed; right:86px; bottom:calc(env(safe-area-inset-bottom, 0px) + 23px); max-width:calc(100vw - 108px); z-index:2147483645; border-radius:99px; padding:8px 16px; display:block; text-align:left; box-shadow:0 10px 26px rgba(20,22,60,.22);';
          info.innerHTML = `<b style="display:block; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(aktif.sekolah)}</b><span style="font-size:10.5px; color:var(--ms-text-muted);">${hitungTotalPorsi(aktif)} porsi${sisa === null ? '' : ` • batas ${escapeHtml(aktif.batasWaktu)}`}</span>`;
          info.onclick = fab.onclick;
          bantuAppendKeBody(info);
        }
        return;
      }

      if (mobileMode) {
        const backdrop = document.createElement('div');
        backdrop.id = 'sipgn-mobile-backdrop';
        backdrop.className = 'ms-ui-root';
        backdrop.style.cssText = 'position:fixed; inset:0; background:rgba(24,26,56,0.5); backdrop-filter:blur(10px); z-index:2147483646;';
        backdrop.onclick = () => { mobilePanelOpen = false; renderPanel(); };
        bantuAppendKeBody(backdrop);
      }

      const isMinimized = !mobileMode && dapatkanPanelMinimized();
      const panel = document.createElement('div');
      panel.id = 'sipgn-autofill-panel';
      aksiStickyEl = null;
      panel.className = 'ms-ui-root ms-aurora-shell ms-scroll';

      if (mobileMode) {
        panel.style.cssText = `
          position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147483647;
          border-radius: 26px 26px 0 0; padding: 14px 16px calc(env(safe-area-inset-bottom, 0px) + 18px);
          max-height: 88vh; overflow-y: auto;
        `;
      } else {
        const savedPos = dapatkanPosisiPanel();
        const posStyle = savedPos
          ? `top: ${savedPos.top}px; left: ${savedPos.left}px;`
          : 'top: 18px; right: 18px;';
        panel.style.cssText = `
          position: fixed; ${posStyle} z-index: 1000000;
          width: ${isMinimized ? 'auto' : '404px'}; max-height: 94vh; overflow-y: auto; ${dapatkanUiPref().padat ? 'zoom:0.88;' : ''}
          border-radius: 24px; padding: ${isMinimized ? '10px 14px' : '16px'};
        `;
      }

      const header = document.createElement('div');
      header.className = 'ms-drag-grip';
      header.style.cssText = `display:flex; align-items:center; justify-content:space-between; gap:8px; ${isMinimized ? '' : 'margin-bottom:12px;'}`;

      const badgeHeaderTitleHtml = availableUpdateRelease
        ? `<span style="font-size:9px; font-weight:800; padding:2px 6px; border-radius:6px; background:rgba(16,185,129,0.22); border:1px solid rgba(16,185,129,0.45); color:var(--ms-emerald); font-family:var(--ms-font-mono); cursor:pointer;" title="Klik untuk install update">⬆️ v${escapeHtml(availableUpdateRelease.version)}</span>`
        : `<span style="font-size:8.5px; font-weight:800; padding:2px 6px; border-radius:6px; background:color-mix(in srgb, var(--ms-violet) 22%, transparent); border:1px solid color-mix(in srgb, var(--ms-violet) 45%, transparent); color:var(--ms-violet); font-family:var(--ms-font-mono);">AI v${escapeHtml(CURRENT_VERSION)}</span>`;

      header.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px;">
          <div style="width:38px; height:38px; border-radius:13px; background:var(--ms-text-main); color:var(--ms-card); display:flex; align-items:center; justify-content:center;">${ikonSVG('bolt', 18)}</div>
          <div>
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-weight:800; font-size:13.5px; letter-spacing:-0.2px; line-height:1.15;">POP - Autofill</span>
              ${badgeHeaderTitleHtml}
            </div>
            <div style="font-size:9.5px; color:var(--ms-text-muted); font-family:var(--ms-font-mono); font-weight:700;"><span>Crafted by <strong style="color:var(--ms-text-muted);">Mindspace Studio</strong></span></div>
          </div>
        </div>
        <div id="ms-header-actions" style="display:flex; align-items:center; gap:5px;"></div>
      `;
      panel.appendChild(header);

      const headerActions = header.querySelector('#ms-header-actions');

      if (availableUpdateRelease) {
        const badgeSpan = header.querySelector('span[title="Klik untuk install update"]');
        if (badgeSpan) badgeSpan.onclick = tampilkanModalDetailUpdate;
      }

      if (!isMinimized) {
        const btnCmd = document.createElement('button');
        btnCmd.className = 'ms-btn ms-btn-ghost';
        btnCmd.style.cssText = 'width:32px; height:32px; padding:0;';
        btnCmd.title = 'Command Palette (Ctrl+K / Alt+K)';
        btnCmd.innerHTML = ikonSVG('search');
        btnCmd.onclick = tampilkanCommandPalette;
        headerActions.appendChild(btnCmd);

        const btnLog = document.createElement('button');
        btnLog.className = 'ms-btn ms-btn-ghost';
        btnLog.style.cssText = 'width:32px; height:32px; padding:0;';
        btnLog.title = 'Riwayat Log Aktivitas';
        btnLog.innerHTML = ikonSVG('log');
        btnLog.onclick = tampilkanModalActivityLog;
        headerActions.appendChild(btnLog);
      } else {
        const pill = document.createElement('span');
        pill.style.cssText = 'font-size:11px; font-family:var(--ms-font-mono); background:var(--ms-soft); padding:3px 8px; border-radius:99px; border:1px solid var(--ms-border);';
        pill.innerHTML = `<span style="color:var(--ms-blue)">🚚${totalPengantaran}</span> <span style="color:var(--ms-violet)">📦${totalPengembalian}</span> <span style="color:var(--ms-teal)">🧼${totalPencucian}</span>`;
        headerActions.appendChild(pill);
      }

      const btnToggleSize = document.createElement('button');
      btnToggleSize.className = 'ms-btn ms-btn-ghost';
      btnToggleSize.style.cssText = 'width:32px; height:32px; padding:0;';
      btnToggleSize.innerHTML = ikonSVG(mobileMode ? 'close' : (isMinimized ? 'plus' : 'min'));
      btnToggleSize.onclick = () => {
        if (mobileMode) mobilePanelOpen = false;
        else simpanPanelMinimized(!isMinimized);
        renderPanel();
      };
      headerActions.appendChild(btnToggleSize);

      aktifkanDraggablePanel(panel, header);

      if (isMinimized) {
        bantuAppendKeBody(panel);
        return;
      }

      const namaSPPG = dapatkanNamaSPPG() || 'SPPG TERDAFTAR';
      const totalPorsiSemua = kpmAktifList().reduce((a, c) => a + hitungTotalPorsi(c), 0);
      const selesaiCount = kpmAktifList().filter((d) => d.statusProses !== 'belum').length;
      const progressPersen = kpmAktifList().length > 0 ? Math.round((selesaiCount / kpmAktifList().length) * 100) : 0;
      const totalSelisihCount = kpmAktifList().filter((d) => hitungSelisihOmpreng(d).adaSelisih).length;

      const ring = hitungRingkasan();
      const bentoHero = document.createElement('div');
      bentoHero.className = 'ms-bento';
      bentoHero.style.cssText = 'padding:18px; margin-bottom:12px; color:#fff; border:0; background:var(--ms-hero); background-size:180% 180%; animation:msBreath 14s ease-in-out infinite; box-shadow:0 24px 40px -22px var(--ms-cyan);';
      const kotak = (label, nilai) => `<div style="flex:1; background:rgba(255,255,255,0.13); border-radius:14px; padding:9px 11px;"><div style="font-size:10px; opacity:.8; font-weight:600;">${label}</div><div style="font-size:18px; font-weight:800;" data-angka="${nilai}">${nilai.toLocaleString('id-ID')}</div></div>`;
      bentoHero.innerHTML = `
        <div style="font-size:13px; font-weight:800; letter-spacing:.3px; margin-bottom:8px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(namaSPPG)}</div>
        <div style="font-size:11px; opacity:.8; font-weight:600;">Jumlah Porsi</div>
        <div style="font-size:40px; font-weight:800; letter-spacing:-1.5px; line-height:1.15;" data-angka="${totalPorsiSemua}">${totalPorsiSemua.toLocaleString('id-ID')}</div>
        <div style="display:flex; gap:7px; margin-top:10px;">${kotak('Porsi Besar', ring.besar)}${kotak('Porsi Kecil', ring.kecil)}${kotak('Total KPM', dataPenugasan.length)}</div>
        ${ring.lain > 0 ? `<div style="font-size:10.5px; opacity:.85; margin-top:7px;">+ ${ring.lain.toLocaleString('id-ID')} porsi Balita / Bumil / Busui</div>` : ''}
        <div style="height:5px; border-radius:9px; background:rgba(255,255,255,0.18); margin-top:12px;"><div class="ms-bar-fill" style="height:5px; border-radius:9px; width:${progressPersen}%; background:#8ff0d0;"></div></div>
        <div style="display:flex; justify-content:space-between; gap:6px; font-size:10.5px; margin-top:7px; opacity:.9;">
          <span><b>${progressPersen}%</b> diproses</span><span>Antar <b>${totalPengantaran}</b></span><span>Ambil <b>${totalPengembalian}</b></span><span>Cuci <b>${totalPencucian}</b></span><span>Selisih <b>${totalSelisihCount}</b></span>
        </div>
      `;
      if (activeTab !== 'aksi') bentoHero.style.display = 'none';
      panel.appendChild(bentoHero);

      // FLOATING DOCK NAVIGATION (4 TAB: WORKSPACE, DAFTAR, AI ENGINE, SISTEM)
      const dockBar = document.createElement('div');
      dockBar.className = 'ms-dock-bar';
      dockBar.innerHTML = `
        <button class="ms-dock-btn ${activeTab === 'aksi' ? 'active' : ''}" data-tab="aksi">${ikonSVG('bolt', 18)}<span>Kerja</span></button>
        <button class="ms-dock-btn ${activeTab === 'daftar' ? 'active' : ''}" data-tab="daftar">${ikonSVG('list', 18)}<span>KPM (${kpmAktifList().length})</span></button>
        <button class="ms-dock-btn ${activeTab === 'ai' ? 'active' : ''}" data-tab="ai">${ikonSVG('spark', 18)}<span>AI</span></button>
        <button class="ms-dock-btn ${activeTab === 'pengaturan' ? 'active' : ''}" data-tab="pengaturan">${ikonSVG('gear', 18)}<span>Sistem</span></button>
      `;
      dockBar.querySelectorAll('.ms-dock-btn').forEach((btn) => {
        btn.onclick = () => { activeTab = btn.dataset.tab; renderPanel(); };
      });

      const content = document.createElement('div');
      if (activeTab === 'aksi') renderTabAksi(content);
      else if (activeTab === 'daftar') renderTabDaftar(content);
      else if (activeTab === 'ai') renderTabAI(content);
      else renderTabPengaturan(content);
      panel.appendChild(content);
      animasikanPanel(panel, content, !panelLama, mobileMode);

      const footer = document.createElement('div');
      footer.style.cssText = 'margin-top:12px; display:flex; justify-content:space-between; align-items:center; font-size:9.5px; color:var(--ms-text-muted); padding:0 4px;';
      const syncStatusText = dapatkanAutoCloudSync()
        ? (cloudSyncState === 'syncing' ? '☁️ Syncing...' : cloudSyncState === 'error' ? '☁️ Offline' : '☁️ Auto-Sync')
        : '☁️ Manual';
      footer.innerHTML = `
        <span>Drag header • <b style="color:var(--ms-text-muted);">Ctrl+K</b> • <span id="ms-cloud-sync-pill" style="color:var(--ms-cyan);">${syncStatusText}</span></span>
        <span>Crafted by <b style="color:var(--ms-text-muted);">Mindspace Studio</b></span>
      `;
      panel.appendChild(footer);
      const barBawah = document.createElement('div');
      barBawah.id = 'ms-bottom-bar';
      if (activeTab === 'aksi' && aksiStickyEl) {
        aksiStickyEl.style.cssText = 'display:flex; flex-direction:column; gap:7px; padding:12px 2px 8px; max-height:36vh; overflow-y:auto;';
        barBawah.appendChild(aksiStickyEl);
      }
      barBawah.appendChild(dockBar);
      panel.appendChild(barBawah);

      bantuAppendKeBody(panel);
    } catch (e) {
      console.error('[Autofill] Error renderPanel:', e);
    }
  }

  /* TAB 1: WORKSPACE & AKSI CEPAT */
  function renderTabAksi(container) {
    const kpmAktif = indexTerpilih >= 0 ? dataPenugasan[indexTerpilih] : null;

    const selectorCard = document.createElement('div');
    selectorCard.className = 'ms-bento';
    selectorCard.style.cssText = 'padding: 11px; margin-bottom: 10px;';

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;';
    topRow.innerHTML = `
      <span style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase;">Target KPM Aktif</span>
      <div style="display:flex; gap:4px;">
        <button id="ms-prev-kpm" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:10px;" title="KPM Sebelumnya" ${dataPenugasan.length <= 1 ? 'disabled' : ''}>◀</button>
        <button id="ms-next-kpm" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:10px;" title="KPM Berikutnya" ${dataPenugasan.length <= 1 ? 'disabled' : ''}>▶</button>
        <button id="ms-next-pending-kpm" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:10px; color:var(--ms-emerald);" title="Lompat ke KPM Belum Diproses" ${dataPenugasan.length === 0 ? 'disabled' : ''}>⏭️</button>
        <button id="ms-quick-wa-ai" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:10px; color:var(--ms-violet);" title="Import Jadwal WhatsApp via AI">💬 WA</button>
        <button id="ms-quick-note" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:10px;" title="Catatan Hari Ini">📝</button>
        <button id="ms-quick-add-kpm" class="ms-btn ms-btn-ghost" style="padding:2px 8px; font-size:10px; color:var(--ms-cyan);">+ Baru</button>
      </div>
    `;
    selectorCard.appendChild(topRow);

    topRow.querySelector('#ms-prev-kpm').onclick = () => {
      if (dataPenugasan.length === 0) return;
      indexTerpilih = geserKPMAktif(-1);
      renderPanel();
    };
    topRow.querySelector('#ms-next-kpm').onclick = () => {
      if (dataPenugasan.length === 0) return;
      indexTerpilih = geserKPMAktif(1);
      renderPanel();
    };
    topRow.querySelector('#ms-next-pending-kpm').onclick = () => pilihKPMBelumBerikutnya(true);
    topRow.querySelector('#ms-quick-wa-ai').onclick = tampilkanModalAiWaParser;
    topRow.querySelector('#ms-quick-note').onclick = tampilkanModalCatatanHarian;
    topRow.querySelector('#ms-quick-add-kpm').onclick = () => tampilkanModalFormKPM(null, null);

    const sel = document.createElement('select');
    sel.className = 'ms-select';
    dataPenugasan.forEach((d, idx) => {
      if (sedangLibur(d) && idx !== indexTerpilih) return;
      const opt = document.createElement('option');
      opt.value = idx;
      const badge = d.statusProses === 'pengantaran' ? '🚚' : d.statusProses === 'pengembalian' ? '📦' : d.statusProses === 'pencucian' ? '🧼' : '⚪';
      const selisihMark = hitungSelisihOmpreng(d).adaSelisih ? ' ⚠️' : '';
      opt.textContent = `${badge} ${d.sekolah} (${hitungTotalPorsi(d)} porsi)${selisihMark}`;
      if (idx === indexTerpilih) opt.selected = true;
      sel.appendChild(opt);
    });
    if (dataPenugasan.length === 0) {
      const opt = document.createElement('option');
      opt.textContent = '-- Belum ada data KPM --';
      sel.appendChild(opt);
    }
    sel.onchange = (e) => { indexTerpilih = Number(e.target.value); renderPanel(); };
    selectorCard.appendChild(sel);

    if (kpmAktif) {
      const statusSteps = [
        { id: 'belum', label: '⚪ Belum' },
        { id: 'pengantaran', label: '🚚 Antar' },
        { id: 'pengembalian', label: '📦 Ambil' },
        { id: 'pencucian', label: '🧼 Cuci' }
      ];

      const pills = [];
      if (Number(kpmAktif.porsiBesar) > 0) pills.push(`Besar: <b>${escapeHtml(kpmAktif.porsiBesar)}</b>`);
      if (Number(kpmAktif.porsiKecil) > 0) pills.push(`Kecil: <b>${escapeHtml(kpmAktif.porsiKecil)}</b>`);
      if (Number(kpmAktif.porsiBalita) > 0) pills.push(`Balita: <b>${escapeHtml(kpmAktif.porsiBalita)}</b>`);
      if (Number(kpmAktif.porsiIbuMenyusui) > 0) pills.push(`Busui: <b>${escapeHtml(kpmAktif.porsiIbuMenyusui)}</b>`);
      if (Number(kpmAktif.porsiIbuHamil) > 0) pills.push(`Bumil: <b>${escapeHtml(kpmAktif.porsiIbuHamil)}</b>`);

      const konflikList = periksaKonflikPreFlight(kpmAktif);
      const selisihObj = hitungSelisihOmpreng(kpmAktif);

      const detailBox = document.createElement('div');
      detailBox.style.cssText = 'margin-top:9px; padding-top:9px; border-top:1px dashed var(--ms-border);';
      detailBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; margin-bottom:7px;">
          <span style="color:var(--ms-text-muted);">Kurir: <b style="color:var(--ms-text-main);">${escapeHtml(kpmAktif.namaKurir || '-')}</b> (${escapeHtml(kpmAktif.platNomor || '-')})</span>
          <span style="font-size:10px; font-family:var(--ms-font-mono); color:var(--ms-cyan);">R${escapeHtml(kpmAktif.ritase || '1')}</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;">
          ${pills.length > 0 ? pills.map((p) => `<span style="font-size:10px; padding:2px 7px; border-radius:6px; background:color-mix(in srgb, var(--ms-cyan) 10%, transparent); border:1px solid color-mix(in srgb, var(--ms-cyan) 22%, transparent); color:var(--ms-text-sub);">${p}</span>`).join('') : '<span style="font-size:10px; color:var(--ms-text-muted);">0 porsi terkonfigurasi</span>'}
          <span style="font-size:10px; padding:2px 7px; border-radius:6px; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.25); color:var(--ms-amber); font-family:var(--ms-font-mono);">⏰ ${escapeHtml(kpmAktif.batasWaktu || '-')}</span>
        </div>
        ${konflikList.length > 0 ? `
          <div style="font-size:10px; color:var(--ms-amber); background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.35); padding:6px 8px; border-radius:8px; margin-bottom:7px; display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <span>🛡️ <b>Konflik:</b> ${escapeHtml(konflikList[0])}</span>
            <button id="ms-inline-ai-fix-btn" class="ms-btn ms-btn-aurora" style="padding:3px 7px; font-size:9.5px; flex-shrink:0;">✨ Fix AI</button>
          </div>
        ` : ''}
        ${selisihObj.adaSelisih ? `
          <div style="font-size:10px; color:var(--ms-rose); background:rgba(244,63,94,0.12); border:1px solid rgba(244,63,94,0.35); padding:5px 8px; border-radius:8px; margin-bottom:7px;">
            📊 <b>Selisih Ompreng:</b> Kirim ${selisihObj.dikirim} • Kembali ${selisihObj.kembali ?? selisihObj.dikirim} (${selisihObj.selisihKembali >= 0 ? '+' : ''}${selisihObj.selisihKembali}) • Cuci ${selisihObj.dicuci ?? '-'}
            ${kpmAktif.catatanSelisih ? `<div style="margin-top:2px; color:var(--ms-rose);">📝 ${escapeHtml(kpmAktif.catatanSelisih)}</div>` : ''}
          </div>
        ` : ''}
        <div id="ms-status-stepper" style="display:grid; grid-template-columns:repeat(4, 1fr); gap:4px; background:var(--ms-soft); padding:3px; border-radius:10px; border:1px solid var(--ms-border);"></div>
      `;

      const fixBtn = detailBox.querySelector('#ms-inline-ai-fix-btn');
      if (fixBtn) {
        fixBtn.onclick = () => {
          Object.assign(kpmAktif, aiGenerateJadwalCerdas(kpmAktif));
          simpanData(dataPenugasan);
          catatAktivitas(`AI Smart Schedule memperbaiki ${kpmAktif.sekolah}`, 'success');
          tampilkanToast('Jadwal diperbaiki otomatis oleh AI!', 'success');
          renderPanel();
        };
      }

      const stepper = detailBox.querySelector('#ms-status-stepper');
      statusSteps.forEach((st) => {
        const isCurrent = (kpmAktif.statusProses || 'belum') === st.id;
        const stepBtn = document.createElement('button');
        stepBtn.className = 'ms-btn';
        stepBtn.style.cssText = `
          padding:4.5px 2px; font-size:9.5px; border-radius:7px;
          background:${isCurrent ? 'color-mix(in srgb, var(--ms-cyan) 20%, transparent)' : 'transparent'};
          border-color:${isCurrent ? 'color-mix(in srgb, var(--ms-cyan) 45%, transparent)' : 'transparent'};
          color:${isCurrent ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};
        `;
        stepBtn.textContent = st.label;
        stepBtn.onclick = () => {
          kpmAktif.statusProses = st.id;
          kpmAktif.terpakai = st.id !== 'belum';
          simpanData(dataPenugasan);
          catatAktivitas(`Ubah tahap ${kpmAktif.sekolah} → ${st.label}`, 'info');
          renderPanel();
        };
        stepper.appendChild(stepBtn);
      });

      selectorCard.appendChild(detailBox);
    }
    container.appendChild(selectorCard);

    const autoKurir = dapatkanAutoKurirMBG();
    const jitterOn = dapatkanJitterMode();
    const realtimeOn = dapatkanRealtimeClock();
    const autoSubmitOn = dapatkanAutoSubmit();

    const quickModesBox = document.createElement('div');
    quickModesBox.className = 'ms-bento';
    quickModesBox.style.cssText = 'padding:9px 10px; margin-bottom:10px; display:grid; grid-template-columns:repeat(2, 1fr); gap:6px;';
    quickModesBox.innerHTML = `
      <button id="ms-tog-kurir" class="ms-btn" style="padding:6px 8px; font-size:10px; justify-content:space-between; background:${autoKurir ? 'color-mix(in srgb, var(--ms-cyan) 18%, transparent)' : 'var(--ms-soft)'}; border-color:${autoKurir ? 'color-mix(in srgb, var(--ms-cyan) 45%, transparent)' : 'var(--ms-border)'}; color:${autoKurir ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
        <span>🛵 Kurir MBG</span><b class="ms-sw" data-on="${autoKurir ? 1 : 0}">${autoKurir ? 'ON' : 'OFF'}</b>
      </button>
      <button id="ms-tog-jitter" class="ms-btn" style="padding:6px 8px; font-size:10px; justify-content:space-between; background:${jitterOn ? 'color-mix(in srgb, var(--ms-violet) 20%, transparent)' : 'var(--ms-soft)'}; border-color:${jitterOn ? 'color-mix(in srgb, var(--ms-violet) 48%, transparent)' : 'var(--ms-border)'}; color:${jitterOn ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
        <span>🎲 Jitter ±1-4m</span><b class="ms-sw" data-on="${jitterOn ? 1 : 0}">${jitterOn ? 'ON' : 'OFF'}</b>
      </button>
      <button id="ms-tog-realtime" class="ms-btn" style="padding:6px 8px; font-size:10px; justify-content:space-between; background:${realtimeOn ? 'color-mix(in srgb, var(--ms-cyan) 20%, transparent)' : 'var(--ms-soft)'}; border-color:${realtimeOn ? 'color-mix(in srgb, var(--ms-cyan) 48%, transparent)' : 'var(--ms-border)'}; color:${realtimeOn ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
        <span>⏱️ Jam Live</span><b class="ms-sw" data-on="${realtimeOn ? 1 : 0}">${realtimeOn ? 'ON' : 'OFF'}</b>
      </button>
      <button id="ms-tog-autosubmit" class="ms-btn" style="padding:6px 8px; font-size:10px; justify-content:space-between; background:${autoSubmitOn ? 'rgba(16,185,129,0.2)' : 'var(--ms-soft)'}; border-color:${autoSubmitOn ? 'rgba(16,185,129,0.48)' : 'var(--ms-border)'}; color:${autoSubmitOn ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
        <span>🚀 Auto-Submit</span><b class="ms-sw" data-on="${autoSubmitOn ? 1 : 0}">${autoSubmitOn ? 'ON' : 'OFF'}</b>
      </button>
    `;
    quickModesBox.querySelector('#ms-tog-kurir').onclick = () => { simpanAutoKurirMBG(!autoKurir); aturCheckboxKurirMBG(); renderPanel(); };
    quickModesBox.querySelector('#ms-tog-jitter').onclick = () => { simpanJitterMode(!jitterOn); renderPanel(); tampilkanToast(`Jitter Mode ±1–4 menit ${!jitterOn ? 'diaktifkan' : 'dimatikan'}.`, 'info', 2000); };
    quickModesBox.querySelector('#ms-tog-realtime').onclick = () => { simpanRealtimeClock(!realtimeOn); renderPanel(); tampilkanToast(`Real-Time Clock ${!realtimeOn ? 'diaktifkan' : 'dimatikan'}.`, 'info', 2000); };
    quickModesBox.querySelector('#ms-tog-autosubmit').onclick = () => { simpanAutoSubmit(!autoSubmitOn); renderPanel(); tampilkanToast(`Auto-Submit (3s countdown) ${!autoSubmitOn ? 'diaktifkan' : 'dimatikan'}.`, 'info', 2200); };
    container.appendChild(quickModesBox);

    const halamanTugasBaru = cekHalamanTugasBaru();
    const halamanPorsiMasal = cekHalamanPorsiMasal();
    const cekLabel = (kata) => [...document.querySelectorAll('label')].some((el) => !el.closest('#sipgn-autofill-panel') && el.offsetParent !== null && el.textContent.includes(kata));
    const adaBerangkat = cekLabel('Waktu Keberangkatan');
    const adaTiba = cekLabel('Waktu Diterima di Tujuan');
    const adaKembali = cekLabel('Waktu Ompreng Kembali di SPPG');
    const adaAmbil = !adaBerangkat && !adaTiba && !adaKembali && (cekLabel('Jumlah Ompreng') || cekLabel('Waktu Dijadwalkan Pengambilan')) && !cekLabel('Dicuci');
    const adaCuci = cekLabel('Jumlah Ompreng Dicuci') || cekLabel('Waktu Mulai Cuci');

    const actionBox = document.createElement('div');
    actionBox.style.cssText = 'display:flex; flex-direction:column; gap:7px; margin-bottom:10px;';

    // [FITUR BARU] Tombol Isi Porsi Semua KPM (cooking/new?step=2)
    if (halamanPorsiMasal) {
      const jumlahKpmBerporsi = kpmAktifList().filter((d) => hitungTotalPorsi(d) > 0).length;
      const autoPorsiOn = dapatkanAutoPorsiStep2();

      const btnPorsi = document.createElement('button');
      btnPorsi.className = 'ms-btn ms-btn-aurora';
      btnPorsi.style.cssText = 'width:100%; padding:11.5px; font-size:12.5px;';
      btnPorsi.disabled = dataPenugasan.length === 0 || isAutomating;
      btnPorsi.innerHTML = `🍱 Isi Porsi Semua KPM (${jumlahKpmBerporsi}/${kpmAktifList().length})`;
      btnPorsi.onclick = () => isiPorsiMasalStep2();
      actionBox.appendChild(btnPorsi);

      const btnAutoPorsi = document.createElement('button');
      btnAutoPorsi.className = 'ms-btn';
      btnAutoPorsi.style.cssText = `width:100%; padding:7px 10px; font-size:10.5px; justify-content:space-between; background:${autoPorsiOn ? 'rgba(16,185,129,0.2)' : 'var(--ms-soft)'}; border-color:${autoPorsiOn ? 'rgba(16,185,129,0.48)' : 'var(--ms-border)'}; color:${autoPorsiOn ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};`;
      btnAutoPorsi.innerHTML = `<span>⚡ Isi otomatis saat Langkah 2 terbuka</span><b class="ms-sw" data-on="${autoPorsiOn ? 1 : 0}">${autoPorsiOn ? 'ON' : 'OFF'}</b>`;
      btnAutoPorsi.onclick = () => {
        simpanAutoPorsiStep2(!autoPorsiOn);
        porsiMasalUrlTerakhir = '';
        tampilkanToast(`Auto-isi porsi Langkah 2 ${!autoPorsiOn ? 'diaktifkan' : 'dimatikan'}.`, 'info', 2200);
        renderPanel();
      };
      actionBox.appendChild(btnAutoPorsi);
    }

    if (halamanTugasBaru) {
      const btn = document.createElement('button');
      btn.className = 'ms-btn ms-btn-aurora';
      btn.style.cssText = 'width:100%; padding:11.5px; font-size:12.5px;';
      btn.disabled = !kpmAktif || isAutomating;
      btn.innerHTML = '⚡ Isi Otomatis Penugasan Baru';
      btn.onclick = () => isiPenugasan(indexTerpilih);
      actionBox.appendChild(btn);
    }

    if (adaBerangkat || adaTiba) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex; gap:6px;';
      if (adaBerangkat) {
        const b1 = document.createElement('button');
        b1.className = 'ms-btn ms-btn-cyan';
        b1.style.cssText = 'flex:1; padding:10px;';
        b1.disabled = !kpmAktif || isAutomating;
        b1.textContent = '🕒 Set Berangkat';
        b1.onclick = async () => {
          if (isAutomating) return;
          isAutomating = true;
          b1.disabled = true; b1.textContent = '⏳...';
          try {
            const ok = await aturWaktuKeberangkatan(kpmAktif?.jamKeberangkatan, 'Waktu Keberangkatan');
            if (ok) { kpmAktif.statusProses = 'pengantaran'; simpanData(dataPenugasan); catatAktivitas(`Set berangkat: ${kpmAktif.sekolah}`, 'success'); tampilkanToast('Jam keberangkatan disimpan!', 'success'); picuAutoSubmitDenganCountdown(); }
            else tampilkanToast('Gagal mengatur jam keberangkatan. Pastikan format jam valid.', 'error');
          } finally {
            isAutomating = false;
            renderPanel();
          }
        };
        row.appendChild(b1);
      }
      if (adaTiba) {
        const b2 = document.createElement('button');
        b2.className = 'ms-btn ms-btn-emerald';
        b2.style.cssText = 'flex:1; padding:10px;';
        b2.disabled = !kpmAktif || isAutomating;
        b2.textContent = '📦 Set Ompreng Tiba';
        b2.onclick = async () => {
          if (isAutomating) return;
          isAutomating = true;
          b2.disabled = true; b2.textContent = '⏳...';
          try {
            const ok = await aturWaktuKeberangkatan(kpmAktif?.jamTibaTujuan, 'Waktu Diterima di Tujuan');
            if (ok) { catatAktivitas(`Set tiba: ${kpmAktif.sekolah}`, 'success'); picuAutoSubmitDenganCountdown(); }
            tampilkanToast(ok ? 'Jam tiba disimpan!' : 'Gagal mengatur jam tiba. Pastikan format jam valid.', ok ? 'success' : 'error');
          } finally {
            isAutomating = false;
            renderPanel();
          }
        };
        row.appendChild(b2);
      }
      actionBox.appendChild(row);
    }

    if (adaAmbil) {
      const btn = document.createElement('button');
      btn.className = 'ms-btn ms-btn-violet';
      btn.style.cssText = 'width:100%; padding:10px;';
      btn.disabled = !kpmAktif || isAutomating;
      btn.textContent = '📦 Isi Pengambilan Ompreng';
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = '⏳ Mengisi...';
        const ok = await isiPengambilanOmpreng(indexTerpilih);
        tampilkanToast(ok ? 'Pengambilan ompreng terisi!' : 'Gagal mengisi pengambilan. Periksa jadwal jam pengambilan.', ok ? 'success' : 'error');
        renderPanel();
      };
      actionBox.appendChild(btn);
    }

    if (adaKembali) {
      const btn = document.createElement('button');
      btn.className = 'ms-btn ms-btn-emerald';
      btn.style.cssText = 'width:100%; padding:10px;';
      btn.disabled = !kpmAktif || isAutomating;
      btn.textContent = '🔄 Set Ompreng Kembali ke SPPG';
      btn.onclick = async () => {
        if (isAutomating) return;
        isAutomating = true;
        btn.disabled = true; btn.textContent = '⏳...';
        try {
          const ok = await aturWaktuKeberangkatan(kpmAktif?.jamOmprengKembaliSPPG, 'Waktu Ompreng Kembali di SPPG');
          if (ok) { kpmAktif.statusProses = 'pengembalian'; simpanData(dataPenugasan); catatAktivitas(`Ompreng kembali: ${kpmAktif.sekolah}`, 'success'); picuAutoSubmitDenganCountdown(); }
          tampilkanToast(ok ? 'Waktu kembali tersimpan!' : 'Gagal mengatur waktu kembali. Periksa jadwal jam kembali.', ok ? 'success' : 'error');
        } finally {
          isAutomating = false;
          renderPanel();
        }
      };
      actionBox.appendChild(btn);
    }

    if (adaCuci) {
      const btn = document.createElement('button');
      btn.className = 'ms-btn ms-btn-cyan';
      btn.style.cssText = 'width:100%; padding:10px;';
      btn.disabled = !kpmAktif || isAutomating;
      btn.textContent = '🧼 Isi Mulai Pencucian';
      btn.onclick = async () => {
        btn.disabled = true; btn.textContent = '⏳ Mengisi...';
        const ok = await isiMulaiPencucian(indexTerpilih);
        tampilkanToast(ok ? 'Form pencucian terisi!' : 'Gagal mengisi pencucian. Periksa jadwal jam cuci.', ok ? 'success' : 'error');
        renderPanel();
      };
      actionBox.appendChild(btn);
    }

    if (halamanTugasBaru || adaBerangkat || adaTiba || adaAmbil || adaKembali || adaCuci) {
      const btnSeq = document.createElement('button');
      btnSeq.className = 'ms-btn ms-btn-ghost';
      btnSeq.style.cssText = 'width:100%; padding:9px; font-size:11px; border-color:color-mix(in srgb, var(--ms-cyan) 35%, transparent); color:var(--ms-cyan);';
      btnSeq.disabled = !kpmAktif || isAutomating;
      btnSeq.innerHTML = '🤖 Jalankan Semua Aksi Halaman Ini (Auto-Sequence)';
      btnSeq.onclick = jalankanAutoSequenceHalaman;
      actionBox.appendChild(btnSeq);
    }

    if (actionBox.children.length === 0) {
      actionBox.innerHTML = `
        <div class="ms-bento" style="padding:14px; text-align:center; font-size:11.5px; color:var(--ms-text-muted); line-height:1.5;">
          💡 Buka halaman <b>Tugas Baru</b>, <b>Tambah Penugasan Produksi (Langkah 2)</b>, atau modal <b>Waktu/Pengambilan/Pencucian</b> pada SIPGN untuk memunculkan tombol eksekusi otomatis.
        </div>
      `;
    }
    // Hanya satu tombol proses yang tampil sesuai tahap di halaman; berganti otomatis saat halaman berubah.
    // (Auto-Sequence tetap tersedia lewat Command Palette: Ctrl+K)
    let tahapTampil = false;
    [...actionBox.querySelectorAll('button')].forEach((b) => {
      const t = b.textContent;
      if (t.includes('Isi otomatis saat Langkah 2')) return;
      if (t.includes('Auto-Sequence') || tahapTampil) { b.remove(); return; }
      tahapTampil = true;
    });
    [...actionBox.children].forEach((el) => { if (el.tagName === 'DIV' && !el.querySelector('button')) el.remove(); });
    aksiStickyEl = actionBox.children.length ? actionBox : null;

    if (kpmAktif) {
      const timelineCard = document.createElement('div');
      timelineCard.className = 'ms-bento';
      timelineCard.style.cssText = 'padding: 10px 12px;';
      timelineCard.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
          <span style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase;">Jadwal Operasional KPM</span>
          <button id="ms-edit-active-kpm" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:10px; color:var(--ms-amber);">✏️ Edit</button>
        </div>
        <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:4px; text-align:center;">
          <div style="background:var(--ms-soft); padding:5px 2px; border-radius:8px; border:1px solid var(--ms-border);">
            <div style="font-size:8.5px; color:var(--ms-text-muted);">Berangkat</div>
            <div style="font-size:10.5px; font-weight:700; font-family:var(--ms-font-mono); color:var(--ms-blue);">${escapeHtml(kpmAktif.jamKeberangkatan || '--:--')}</div>
          </div>
          <div style="background:var(--ms-soft); padding:5px 2px; border-radius:8px; border:1px solid var(--ms-border);">
            <div style="font-size:8.5px; color:var(--ms-text-muted);">Tiba</div>
            <div style="font-size:10.5px; font-weight:700; font-family:var(--ms-font-mono); color:var(--ms-emerald);">${escapeHtml(kpmAktif.jamTibaTujuan || '--:--')}</div>
          </div>
          <div style="background:var(--ms-soft); padding:5px 2px; border-radius:8px; border:1px solid var(--ms-border);">
            <div style="font-size:8.5px; color:var(--ms-text-muted);">Ambil</div>
            <div style="font-size:10.5px; font-weight:700; font-family:var(--ms-font-mono); color:var(--ms-violet);">${escapeHtml(kpmAktif.jamJadwalPengambilan || '--:--')}</div>
          </div>
          <div style="background:var(--ms-soft); padding:5px 2px; border-radius:8px; border:1px solid var(--ms-border);">
            <div style="font-size:8.5px; color:var(--ms-text-muted);">Kembali</div>
            <div style="font-size:10.5px; font-weight:700; font-family:var(--ms-font-mono); color:var(--ms-amber);">${escapeHtml(kpmAktif.jamOmprengKembaliSPPG || '--:--')}</div>
          </div>
          <div style="background:var(--ms-soft); padding:5px 2px; border-radius:8px; border:1px solid var(--ms-border);">
            <div style="font-size:8.5px; color:var(--ms-text-muted);">Cuci</div>
            <div style="font-size:10.5px; font-weight:700; font-family:var(--ms-font-mono); color:var(--ms-teal);">${escapeHtml(kpmAktif.jamMulaiCuci || '--:--')}</div>
          </div>
        </div>
      `;
      timelineCard.querySelector('#ms-edit-active-kpm').onclick = () => tampilkanModalFormKPM(kpmAktif, indexTerpilih);
      container.appendChild(timelineCard);
    }
    lengkapiTabAksi(container, selectorCard, quickModesBox, actionBox);
  }

  function lengkapiTabAksi(container, selectorCard, quickModesBox, actionBox) {
    if (!isMobileDevice()) return;

    // Handphone: aksi utama di atas, sisanya di balik "Lainnya"
    actionBox.querySelectorAll('button').forEach((b) => { b.style.padding = '15px'; b.style.fontSize = '14px'; });
    const more = document.createElement('button');
    more.className = 'ms-btn ms-btn-ghost';
    more.style.cssText = 'width:100%; padding:11px; margin-bottom:10px;';
    more.textContent = mobileMoreOpen ? 'Sembunyikan' : 'Lainnya ···';
    more.onclick = () => { mobileMoreOpen = !mobileMoreOpen; renderPanel(); };
    container.insertBefore(more, quickModesBox);
    if (!mobileMoreOpen) {
      [...container.children].slice([...container.children].indexOf(more) + 1).forEach((el) => { el.style.display = 'none'; });
    }

    let startX = null;
    let startY = null;
    selectorCard.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive: true });
    selectorCard.addEventListener('touchend', (e) => {
      if (startX === null || isAutomating) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      startX = null;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      selectorCard.querySelector(dx < 0 ? '#ms-next-kpm' : '#ms-prev-kpm')?.click();
    }, { passive: true });
  }

  /* TAB 2: DAFTAR KPM, SEARCH, FILTER, SORTING, INLINE QUICK-EDIT & CSV */
  function renderTabDaftar(container) {
    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'display:flex; flex-direction:column; gap:7px; margin-bottom:10px;';

    const searchRow = document.createElement('div');
    searchRow.style.cssText = 'display:flex; gap:6px;';
    searchRow.innerHTML = `
      <input id="ms-search-kpm" class="ms-input" placeholder="🔍 Cari sekolah / kurir..." value="${escapeHtml(searchQuery)}" style="padding:7.5px 10px; font-size:11.5px;" />
      <button id="ms-btn-undo" class="ms-btn ms-btn-ghost" style="padding:0 8px; flex-shrink:0;" title="Batalkan perubahan terakhir (Shift+klik: ulangi)">↩</button>
      <button id="ms-btn-csv" class="ms-btn ms-btn-ghost" style="padding:0 8px; flex-shrink:0;" title="Ekspor semua KPM ke CSV">⬇ CSV</button>
      <button id="ms-btn-wa-import-tab" class="ms-btn ms-btn-violet" style="padding:0 9px; flex-shrink:0;" title="AI Parser Jadwal WhatsApp">💬 WA</button>
      <button id="ms-btn-add-kpm-tab" class="ms-btn ms-btn-emerald" style="padding:0 11px; flex-shrink:0;">+ KPM</button>
    `;
    toolbar.appendChild(searchRow);
    searchRow.querySelector('#ms-btn-undo').onclick = (e) => undoRedoData(e.shiftKey ? 'redo' : 'undo');
    searchRow.querySelector('#ms-btn-csv').onclick = eksporCSVKpm;

    const filterRow = document.createElement('div');
    filterRow.style.cssText = 'display:flex; gap:4px; align-items:center;';
    const filters = [
      { id: 'semua', label: 'Semua' },
      { id: 'belum', label: '⚪ Belum' },
      { id: 'pengantaran', label: '🚚 Antar' },
      { id: 'pengembalian', label: '📦 Ambil' },
      { id: 'pencucian', label: '🧼 Cuci' }
    ];
    if (isMobileDevice()) filters.splice(2, filters.length - 2, { id: 'diproses', label: 'Diproses' });
    else if (filterStatus === 'diproses') filterStatus = 'semua';
    const viewRow = document.createElement('div');
    viewRow.className = 'ms-seg';
    viewRow.innerHTML = [['daftar', 'Daftar'], ['linimasa', 'Linimasa'], ['ritase', 'Per Ritase'], ['kurir', 'Per Kurir']]
      .map(([id, label]) => `<button data-view="${id}" class="${kpmViewMode === id ? 'on' : ''}">${label}</button>`).join('');
    viewRow.querySelectorAll('button').forEach((b) => { b.onclick = () => { kpmViewMode = b.dataset.view; renderPanel(); }; });
    toolbar.appendChild(viewRow);

    filters.forEach((f) => {
      const btn = document.createElement('button');
      btn.className = 'ms-btn';
      const active = filterStatus === f.id;
      btn.style.cssText = `
        flex:1; padding:5px 2px; font-size:9.5px; border-radius:8px;
        background:${active ? 'color-mix(in srgb, var(--ms-cyan) 22%, transparent)' : 'var(--ms-soft)'};
        border-color:${active ? 'color-mix(in srgb, var(--ms-cyan) 50%, transparent)' : 'var(--ms-border)'};
        color:${active ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};
      `;
      btn.textContent = f.label;
      btn.onclick = () => { filterStatus = f.id; renderPanel(); };
      filterRow.appendChild(btn);
    });
    toolbar.appendChild(filterRow);

    const sortExportRow = document.createElement('div');
    sortExportRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px;';
    sortExportRow.innerHTML = `
      <select id="ms-sort-kpm" class="ms-select" style="padding:5px 24px 5px 8px; font-size:10px; width:auto; flex:1;">
        <option value="default" ${sortMode === 'default' ? 'selected' : ''}>Urutan: Default</option>
        <option value="nama" ${sortMode === 'nama' ? 'selected' : ''}>Urutan: Nama A–Z</option>
        <option value="porsi" ${sortMode === 'porsi' ? 'selected' : ''}>Urutan: Porsi Terbanyak</option>
        <option value="ritase" ${sortMode === 'ritase' ? 'selected' : ''}>Urutan: Ritase</option>
      </select>
      <button id="ms-btn-export-csv" class="ms-btn ms-btn-ghost" style="padding:5px 8px; font-size:10px;" title="Export ke CSV">📤 CSV</button>
      <button id="ms-btn-import-csv" class="ms-btn ms-btn-ghost" style="padding:5px 8px; font-size:10px;" title="Import dari CSV">📥 CSV</button>
      <input type="file" id="ms-input-csv-file" accept=".csv,text/csv" style="display:none;" />
    `;
    toolbar.appendChild(sortExportRow);
    container.appendChild(toolbar);

    const searchInput = searchRow.querySelector('#ms-search-kpm');
    searchInput.oninput = (e) => {
      searchQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderPanel();
      const restored = document.getElementById('ms-search-kpm');
      if (restored) { restored.focus(); restored.setSelectionRange(pos, pos); }
    };
    searchRow.querySelector('#ms-btn-wa-import-tab').onclick = tampilkanModalAiWaParser;
    searchRow.querySelector('#ms-btn-add-kpm-tab').onclick = () => tampilkanModalFormKPM(null, null);
    sortExportRow.querySelector('#ms-sort-kpm').onchange = (e) => { sortMode = e.target.value; renderPanel(); };
    sortExportRow.querySelector('#ms-btn-export-csv').onclick = exportCSVData;
    const csvInput = sortExportRow.querySelector('#ms-input-csv-file');
    sortExportRow.querySelector('#ms-btn-import-csv').onclick = () => csvInput.click();
    csvInput.onchange = (e) => importCSVData(e.target.files?.[0]);

    const listWrap = document.createElement('div');
    listWrap.className = 'ms-scroll';
    listWrap.style.cssText = 'max-height: 44vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 2px;';

    let filtered = dataPenugasan
      .map((item, originalIdx) => ({ item, originalIdx }))
      .filter(({ item }) => {
        const matchSearch = !searchQuery || String(item.sekolah || '').toLowerCase().includes(searchQuery.toLowerCase()) || (item.namaKurir || '').toLowerCase().includes(searchQuery.toLowerCase());
        const matchFilter = filterStatus === 'semua' || (filterStatus === 'diproses' ? (item.statusProses || 'belum') !== 'belum' : (item.statusProses || 'belum') === filterStatus);
        return matchSearch && matchFilter && !sedangLibur(item);
      });

    if (sortMode === 'nama') {
      filtered.sort((a, b) => String(a.item.sekolah || '').localeCompare(String(b.item.sekolah || '')));
    } else if (sortMode === 'porsi') {
      filtered.sort((a, b) => hitungTotalPorsi(b.item) - hitungTotalPorsi(a.item));
    } else if (sortMode === 'ritase') {
      filtered.sort((a, b) => Number(a.item.ritase || 1) - Number(b.item.ritase || 1));
    }

    const kunciGrup = (item) => kpmViewMode === 'ritase' ? `Ritase ${item.ritase || '1'}` : kpmViewMode === 'kurir' ? (item.namaKurir || 'Tanpa kurir') : '';
    if (kpmViewMode === 'linimasa') filtered.sort((a, b) => String(a.item.batasWaktu || '99').padStart(5, '0').localeCompare(String(b.item.batasWaktu || '99').padStart(5, '0')));
    else if (kpmViewMode !== 'daftar') filtered.sort((a, b) => kunciGrup(a.item).localeCompare(kunciGrup(b.item), 'id', { numeric: true }));
    let grupSebelumnya = null;

    const daftarLibur = dataPenugasan.filter((d) => sedangLibur(d));
    if (filtered.length === 0) {
      listWrap.innerHTML = `<div class="ms-bento" style="padding:20px; text-align:center; font-size:11.5px; color:var(--ms-text-muted);">Tidak ada data KPM yang cocok.</div>`;
    } else {
      filtered.forEach(({ item, originalIdx }) => {
        const isSelected = originalIdx === indexTerpilih;
        const isInlineEditing = inlineEditIdx === originalIdx;
        const selisihObj = hitungSelisihOmpreng(item);

        const grup = kunciGrup(item);
        if (grup && grup !== grupSebelumnya) {
          grupSebelumnya = grup;
          const anggota = filtered.filter((x) => kunciGrup(x.item) === grup);
          const judul = document.createElement('div');
          judul.style.cssText = 'font-size:10.5px; font-weight:800; color:var(--ms-text-muted); padding:5px 4px 0; display:flex; justify-content:space-between;';
          judul.innerHTML = `<span>${escapeHtml(grup)}</span><span>${anggota.length} KPM • ${anggota.reduce((a, x) => a + hitungTotalPorsi(x.item), 0)} porsi</span>`;
          listWrap.appendChild(judul);
        }

        const card = document.createElement('div');
        card.className = 'ms-bento';
        card.style.cssText = `
          padding: 11px 12px; cursor: pointer; flex-shrink: 0;
          border-color: ${isSelected ? 'var(--ms-cyan)' : selisihObj.adaSelisih ? 'rgba(244,63,94,0.4)' : 'var(--ms-border)'};
          background: ${isSelected ? 'color-mix(in srgb, var(--ms-cyan) 12%, transparent)' : 'var(--ms-bg-bento)'};
        `;

        const statusIkon = item.statusProses === 'pengantaran' ? '🚚' : item.statusProses === 'pengembalian' ? '📦' : item.statusProses === 'pencucian' ? '🧼' : '⚪';
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <div style="overflow:hidden; flex:1;" class="ms-select-kpm-area">
              <div style="font-size:12px; font-weight:700; color:var(--ms-text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${statusIkon} ${escapeHtml(item.sekolah)} ${selisihObj.adaSelisih ? '<span style="color:var(--ms-rose); font-size:10px;">⚠️</span>' : ''}
              </div>
              <div style="font-size:10px; color:var(--ms-text-muted); margin-top:2px;">
                ${jenisKPM(item) === 'posyandu' ? '👶 Posyandu' : '🏫 Sekolah'} • <b style="color:var(--ms-emerald);">${hitungTotalPorsi(item)} porsi</b> • R${escapeHtml(item.ritase || '1')} • ⏰ ${escapeHtml(item.batasWaktu || '-')}
              </div>
            </div>
            <div style="display:flex; gap:3px; flex-shrink:0;">
              <button class="ms-btn ms-btn-ghost ms-btn-quick-inline" style="padding:4px 6px; font-size:10px; color:var(--ms-cyan);" title="Quick-Edit Porsi & Jam">⚡</button>
              <button class="ms-btn ms-btn-ghost ms-btn-dup-item" style="padding:4px 6px; font-size:10px;" title="Duplikat">📑</button>
              <button class="ms-btn ms-btn-ghost ms-btn-edit-item" style="padding:4px 6px; font-size:10px; color:var(--ms-amber);" title="Edit Lengkap">✏️</button>
              <button class="ms-btn ms-btn-danger ms-btn-del-item" style="padding:4px 6px; font-size:10px;" title="Hapus">🗑️</button>
            </div>
          </div>

          ${isInlineEditing ? `
            <div class="ms-inline-editor" style="margin-top:8px; padding-top:8px; border-top:1px dashed var(--ms-border); display:flex; flex-direction:column; gap:6px;">
              <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px;">
                <div>
                  <label style="font-size:8.5px; color:var(--ms-text-muted); display:block;">P. Besar</label>
                  <input type="number" class="ms-input ms-qe-besar" value="${escapeHtml(item.porsiBesar)}" style="padding:4px 6px; font-size:11px;" />
                </div>
                <div>
                  <label style="font-size:8.5px; color:var(--ms-text-muted); display:block;">P. Kecil</label>
                  <input type="number" class="ms-input ms-qe-kecil" value="${escapeHtml(item.porsiKecil)}" style="padding:4px 6px; font-size:11px;" />
                </div>
                <div>
                  <label style="font-size:8.5px; color:var(--ms-text-muted); display:block;">Ritase</label>
                  <input type="number" class="ms-input ms-qe-ritase" value="${escapeHtml(item.ritase || '1')}" style="padding:4px 6px; font-size:11px;" />
                </div>
              </div>
              <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px;">
                <div>
                  <label style="font-size:8.5px; color:var(--ms-text-muted); display:block;">Berangkat</label>
                  <input type="text" class="ms-input ms-qe-berangkat" value="${escapeHtml(item.jamKeberangkatan)}" placeholder="10:00" style="padding:4px 6px; font-size:11px; font-family:var(--ms-font-mono);" />
                </div>
                <div>
                  <label style="font-size:8.5px; color:var(--ms-text-muted); display:block;">Ambil</label>
                  <input type="text" class="ms-input ms-qe-ambil" value="${escapeHtml(item.jamJadwalPengambilan)}" placeholder="11:00" style="padding:4px 6px; font-size:11px; font-family:var(--ms-font-mono);" />
                </div>
                <div>
                  <label style="font-size:8.5px; color:var(--ms-text-muted); display:block;">Cuci</label>
                  <input type="text" class="ms-input ms-qe-cuci" value="${escapeHtml(item.jamMulaiCuci)}" placeholder="12:30" style="padding:4px 6px; font-size:11px; font-family:var(--ms-font-mono);" />
                </div>
              </div>
              <div style="display:flex; gap:5px; justify-content:flex-end;">
                <button class="ms-btn ms-btn-ghost ms-qe-cancel" style="padding:4px 8px; font-size:10px;">Batal</button>
                <button class="ms-btn ms-btn-emerald ms-qe-save" style="padding:4px 10px; font-size:10px;">💾 Simpan Cepat</button>
              </div>
            </div>
          ` : ''}
        `;

        card.querySelector('.ms-select-kpm-area').onclick = () => { indexTerpilih = originalIdx; activeTab = 'aksi'; renderPanel(); };
        card.querySelector('.ms-btn-quick-inline').onclick = (e) => {
          e.stopPropagation();
          inlineEditIdx = isInlineEditing ? null : originalIdx;
          renderPanel();
        };

        if (isInlineEditing) {
          const edBox = card.querySelector('.ms-inline-editor');
          edBox.onclick = (e) => e.stopPropagation();
          edBox.querySelector('.ms-qe-cancel').onclick = () => { inlineEditIdx = null; renderPanel(); };
          edBox.querySelector('.ms-qe-save').onclick = () => {
            item.porsiBesar = edBox.querySelector('.ms-qe-besar').value.trim();
            item.porsiKecil = edBox.querySelector('.ms-qe-kecil').value.trim();
            item.ritase = edBox.querySelector('.ms-qe-ritase').value.trim() || '1';
            item.jamKeberangkatan = edBox.querySelector('.ms-qe-berangkat').value.trim();
            item.jamJadwalPengambilan = edBox.querySelector('.ms-qe-ambil').value.trim();
            item.jamMulaiCuci = edBox.querySelector('.ms-qe-cuci').value.trim();
            inlineEditIdx = null;
            simpanData(dataPenugasan);
            catatAktivitas(`Quick-Edit KPM: ${item.sekolah}`, 'info');
            tampilkanToast(`Perubahan cepat "${escapeHtml(item.sekolah)}" disimpan!`, 'success', 2200);
            renderPanel();
          };
        }

        card.querySelector('.ms-btn-dup-item').onclick = (e) => {
          e.stopPropagation();
          const copy = { ...item, sekolah: `${item.sekolah} (Copy)`, terpakai: false, statusProses: 'belum' };
          dataPenugasan.splice(originalIdx + 1, 0, copy);
          simpanData(dataPenugasan);
          tampilkanToast('Data KPM diduplikat!', 'info');
          renderPanel();
        };
        card.querySelector('.ms-btn-edit-item').onclick = (e) => { e.stopPropagation(); tampilkanModalFormKPM(item, originalIdx); };
        card.querySelector('.ms-btn-del-item').onclick = (e) => {
          e.stopPropagation();
          tampilkanModalKonfirmasiModern('Hapus KPM?', `Hapus <b>${escapeHtml(item.sekolah)}</b> dari daftar?`, () => {
            dataPenugasan.splice(originalIdx, 1);
            if (inlineEditIdx === originalIdx) inlineEditIdx = null;
            if (indexTerpilih >= dataPenugasan.length) indexTerpilih = dataPenugasan.length - 1;
            simpanData(dataPenugasan);
            renderPanel();
          });
        };
        listWrap.appendChild(card);
      });
    }
    container.appendChild(listWrap);
    renderPanelLibur(container, daftarLibur);

    if (dataPenugasan.length > 0) {
      const resetRow = document.createElement('div');
      resetRow.style.cssText = 'display:flex; gap:6px; margin-top:8px;';
      resetRow.innerHTML = `
        <button id="ms-reset-status-all" class="ms-btn ms-btn-ghost" style="flex:1; padding:7.5px; font-size:10.5px;">🔄 Reset Status Semua</button>
        <button id="ms-delete-all-kpm" class="ms-btn ms-btn-danger" style="flex:1; padding:7.5px; font-size:10.5px;">🗑️ Kosongkan Semua</button>
      `;
      resetRow.querySelector('#ms-reset-status-all').onclick = () => {
        tampilkanModalKonfirmasiModern('Reset Status?', 'Kembalikan status seluruh KPM menjadi Belum Diproses?', () => {
          dataPenugasan.forEach((d) => { d.terpakai = false; d.statusProses = 'belum'; });
          simpanData(dataPenugasan);
          renderPanel();
        });
      };
      resetRow.querySelector('#ms-delete-all-kpm').onclick = () => {
        tampilkanModalKonfirmasiModern('Kosongkan Daftar?', 'Hapus seluruh data KPM dari penyimpanan lokal?', () => {
          dataPenugasan = []; indexTerpilih = -1; simpanData(dataPenugasan); renderPanel();
        });
      };
      container.appendChild(resetRow);
    }
  }

  /* TAB 3: MINDSPACE AI ENGINE & AI SUPPORT CHAT */
  function renderTabAI(container) {
    // 1. Kartu AI Support Chat
    const chatCard = document.createElement('div');
    chatCard.className = 'ms-bento';
    chatCard.style.cssText = 'padding: 10px; display: flex; flex-direction: column; gap: 8px;';

    const chatHeader = document.createElement('div');
    chatHeader.style.cssText = 'display:flex; justify-content:space-between; align-items:center;';
    chatHeader.innerHTML = `
      <span style="font-size:10px; font-weight:800; color:var(--ms-cyan); text-transform:uppercase;">🤖 AI Support & Diagnosa Sesi</span>
      <button id="ms-ai-clear-chat" class="ms-btn ms-btn-ghost" style="padding:2px 7px; font-size:9.5px;">🧹 Bersihkan</button>
    `;
    chatHeader.querySelector('#ms-ai-clear-chat').onclick = () => {
      aiChatHistory = [aiChatHistory[0]];
      aiAgenContents = [];
      renderPanel();
    };
    chatCard.appendChild(chatHeader);

    const messagesBox = document.createElement('div');
    messagesBox.id = 'ms-ai-chat-messages';
    messagesBox.className = 'ms-scroll';
    messagesBox.style.cssText = 'height: 240px; overflow-y: auto; display: flex; flex-direction: column; gap: 7px; padding: 4px 2px;';

    aiChatHistory.forEach((msg) => {
      const bubble = document.createElement('div');
      bubble.className = msg.role === 'user' ? 'ms-ai-bubble-user' : 'ms-ai-bubble-bot';
      bubble.innerHTML = formatRichTextSimple(msg.text);
      messagesBox.appendChild(bubble);
      if (msg.role === 'assistant' && msg.q) {
        const fb = document.createElement('div');
        fb.style.cssText = 'display:flex; gap:6px; margin:-3px 0 2px 4px; font-size:10px; align-items:center;';
        if (msg.fb) fb.innerHTML = '<span style="opacity:.6;">Terima kasih atas umpan baliknya 🙏</span>';
        else {
          fb.innerHTML = '<button class="ms-btn ms-btn-ghost" data-fb="1" style="padding:1px 8px; font-size:11px;" title="Berguna">👍</button><button class="ms-btn ms-btn-ghost" data-fb="-1" style="padding:1px 8px; font-size:11px;" title="Kurang tepat">👎</button>';
          fb.onclick = (e) => { const b = e.target.closest('[data-fb]'); if (!b) return; msg.fb = +b.dataset.fb; agenKirimFeedback(msg.fb, msg.q, msg.text); renderPanel(); };
        }
        messagesBox.appendChild(fb);
      }
    });

    if (aiChatThinking) {
      const typingBubble = document.createElement('div');
      typingBubble.className = 'ms-ai-bubble-bot';
      typingBubble.style.color = 'var(--ms-cyan)';
      typingBubble.textContent = '⏳ sedang mengetik ...';
      messagesBox.appendChild(typingBubble);
    }

    chatCard.appendChild(messagesBox);

    const kirimPertanyaanKeAI = async (teksPrompt) => {
      let q = String(teksPrompt || '').trim();
      if (!q && aiAgenImgs.length) q = 'Baca gambar ini dan jelaskan isinya serta apa yang bisa dilakukan dengan datanya.';
      if (!q || aiChatThinking) return;
      const lampiran = aiAgenImgs; aiAgenImgs = [];
      aiChatHistory.push({ role: 'user', text: lampiran.length ? q + ` 📎×${lampiran.length}` : q });
      aiChatThinking = true;
      renderPanel();

      const balasan = await tanyaAgenAI(q, lampiran.map((g) => ({ mimeType: g.mimeType, data: g.data })));
      aiChatHistory.push({ role: 'assistant', text: balasan, q });
      aiChatThinking = false;
      renderPanel();
    };

    if (_diagnosaSiap && !aiPromptTertunda) { aiPromptTertunda = _diagnosaSiap; _diagnosaSiap = null; }
    if (aiPromptTertunda) { const pt = aiPromptTertunda; aiPromptTertunda = null; setTimeout(() => kirimPertanyaanKeAI(pt), 50); }

    // Quick Prompts Chips
    const chipsRow = document.createElement('div');
    chipsRow.className = 'ms-scroll';
    chipsRow.style.cssText = 'display:flex; gap:4px; overflow-x:auto; padding-bottom:2px;';
    const quickPrompts = [
      { label: '🔍 Audit Konflik KPM', text: 'Audit dan cek konflik jadwal semua KPM saya sekarang' },
      { label: '🛠️ Diagnosa Form', text: 'Kenapa form SIPGN gagal terisi dan bagaimana solusinya?' },
      { label: '📊 Cek Ompreng', text: 'Analisis selisih ompreng dari data KPM saya' },
      { label: '🌅 Briefing Hari Ini', text: 'Beri briefing singkat hari ini: berapa KPM, mana yang libur, mana yang rawan, dan apa yang sebaiknya dikerjakan dulu' },
      { label: '🧭 Saran Urutan', text: 'Susun urutan kerja yang disarankan untuk KPM yang belum diproses dan jelaskan alasannya' },
      { label: '📝 Laporan Harian', text: 'Buatkan rekap laporan harian siap kirim ke WhatsApp' },
      { label: '🩺 Cek Skrip', text: 'Periksa kesehatan skrip dan apakah tampilan SIPGN berubah' },
      { label: '🔎 Data Janggal', text: 'Cari data yang janggal atau mencurigakan di seluruh KPM' },
      { label: '🧹 Rapikan Data', text: 'Rapikan format nama sekolah, plat, dan jam di seluruh KPM' },
      { label: '🔮 Prediksi Jam', text: 'Prediksikan jam untuk KPM yang jamnya masih kosong' },
      { label: '💌 Pesan Selisih', text: 'Buatkan pesan sopan ke sekolah yang ompreng kembali kurang' },
      { label: '🛫 Pre-flight Cek', text: 'Lakukan pre-flight check untuk semua KPM aktif hari ini: periksa jam, porsi, kurir, plat, konflik, lalu beri daftar yang harus diperbaiki dan usulkan perbaikannya' },
      { label: '📝 Bantu Isi Form', text: 'Baca form SIPGN yang sedang terbuka lalu usulkan pengisiannya dari data KPM aktif saya (jangan sentuh foto dan jangan tekan Simpan)' },
      { label: '⚠️ Risiko Terlambat', text: 'Prediksi KPM mana yang berisiko terlambat hari ini dan sebutkan alasannya serta langkah pencegahan' },
      { label: '👯 Cek Duplikat', text: 'Cari KPM yang kemungkinan duplikat atau ejaannya berbeda dan usulkan penggabungan/perapian' },
      { label: '🧑‍🔧 Kurir Absen?', text: 'Simulasikan jika salah satu kurir absen hari ini dan sarankan pembagian ulang. Tanyakan dulu kurir mana (pakai tanya_klarifikasi)' },
      { label: '🌇 Evaluasi Hari', text: 'Evaluasi hari ini: apa yang berjalan baik, apa yang terlewat, dan saran untuk besok' },
      { label: '📈 Pola Kerja', text: 'Analisis pola kerja saya dan beri tips peningkatan berdasarkan data' },
      { label: '🗂️ Riwayat Usulan', text: 'Tampilkan riwayat usulan AI yang pernah saya setujui atau tolak' },
      { label: '🛟 Buat Tiket', text: 'Bantu saya membuat tiket bantuan ke admin tentang masalah yang saya alami. Tanyakan dulu masalahnya bila belum jelas.' },
      { label: '↩️ Batalkan Terakhir', text: 'Batalkan perubahan data terakhir' },
      { label: '💬 Balas Pesan WA', text: 'Saya akan menempelkan pesan WhatsApp yang masuk. Sarankan 2 pilihan balasan sopan (singkat dan lengkap). Pesannya: ' },
      { label: '📅 Laporan Mingguan', text: 'Buatkan laporan mingguan siap kirim berdasarkan data dan jurnal yang ada, format ringkas untuk WhatsApp' },
      { label: '📷 Baca Foto Jadwal', gambar: true, text: 'Baca foto jadwal ini lalu usulkan penambahan KPM-nya (usulkan_tambah_dari_wa dengan daftar). Jangan mengarang angka yang tidak terbaca.' },
      { label: '🧾 Baca Nota Ompreng', gambar: true, text: 'Baca nota/struk ompreng ini dan cocokkan jumlahnya dengan data selisih ompreng saya.' },
      { label: '🖼️ Analisis Galat', gambar: true, text: 'Analisis tangkapan layar galat SIPGN ini: apa penyebabnya dan langkah perbaikannya.' },
      { label: '📓 Jurnal Hari Ini', text: 'Susun draf jurnal harian dari kejadian hari ini' }
    ];
    quickPrompts.forEach((qp) => {
      const chip = document.createElement('button');
      chip.className = 'ms-btn ms-btn-ghost';
      chip.style.cssText = 'padding:4px 8px; font-size:9.5px; white-space:nowrap; flex-shrink:0; border-radius:99px;';
      chip.textContent = qp.label;
      chip.disabled = aiChatThinking;
      chip.onclick = () => {
        if (qp.gambar) {
          const inp = document.getElementById('ms-ai-chat-input'); if (inp) inp.value = qp.text;
          const at = document.getElementById('ms-ai-chat-attach'); if (at) at.click(); tampilkanToast('Pilih gambar, lalu tekan kirim.', 'info', 2500); return;
        }
        kirimPertanyaanKeAI(qp.text);
      };
      chipsRow.appendChild(chip);
    });
    const pakarOn = (() => { try { return localStorage.getItem('ms_ai_pakar') === '1'; } catch (e) { return false; } })();
    const chipPakar = document.createElement('button');
    chipPakar.className = 'ms-btn ms-btn-ghost'; chipPakar.style.cssText = 'padding:4px 8px; font-size:9.5px; white-space:nowrap; flex-shrink:0; border-radius:99px;';
    chipPakar.textContent = pakarOn ? '🔧 Mode Pakar: ON' : '🔧 Mode Pakar: OFF';
    chipPakar.title = 'Tampilkan alat yang dipakai AI di setiap jawaban';
    chipPakar.onclick = () => { try { localStorage.setItem('ms_ai_pakar', pakarOn ? '0' : '1'); } catch (e) {} renderPanel(); };
    chipsRow.appendChild(chipPakar);
    const chipCsv = document.createElement('button');
    chipCsv.className = 'ms-btn ms-btn-ghost'; chipCsv.style.cssText = chipPakar.style.cssText;
    chipCsv.textContent = '📥 Impor CSV/TSV (AI)'; chipCsv.title = 'AI memetakan kolom file CSV/TSV/teks ke data KPM; Anda menyetujui hasilnya';
    chipCsv.onclick = () => {
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.csv,.tsv,.txt,text/csv,text/plain';
      fi.onchange = () => { const f = fi.files[0]; if (!f) return; if (f.size > 200000) return tampilkanToast('File terlalu besar (maks 200 KB).', 'warning'); const rd = new FileReader(); rd.onload = () => { aiPromptTertunda = 'Berikut isi file tabel (CSV/TSV). Petakan kolomnya ke data KPM (sekolah, porsiBesar, porsiKecil, batasWaktu, namaKurir, platNomor, ritase, dll.), lalu usulkan penambahan dengan usulkan_tambah_dari_wa (parameter daftar). Beri tahu kolom yang tidak bisa dipetakan.\n\n---\n' + String(rd.result).slice(0, 8000); renderPanel(); }; rd.readAsText(f); };
      fi.click();
    };
    chipsRow.appendChild(chipCsv);
    chatCard.appendChild(chipsRow);

    // Input Row
    const inputRow = document.createElement('div');
    inputRow.style.cssText = 'display:flex; gap:6px;';
    inputRow.innerHTML = `
      <input id="ms-ai-chat-input" class="ms-input" placeholder="Tanya AI seputar jadwal, WA parser, atau error..." style="padding:8px 10px; font-size:11.5px;" ${aiChatThinking ? 'disabled' : ''} />
      <button id="ms-ai-chat-attach" class="ms-btn ms-btn-ghost" style="padding:0 9px; flex-shrink:0;" title="Lampirkan gambar (jadwal, catatan, struk)" ${aiChatThinking ? 'disabled' : ''}>📎</button>
      ${(window.SpeechRecognition || window.webkitSpeechRecognition) ? '<button id="ms-ai-chat-mic" class="ms-btn ms-btn-ghost" style="padding:0 9px; flex-shrink:0;" title="Bicara">🎤</button>' : ''}
      <button id="ms-ai-chat-send" class="ms-btn ms-btn-cyan" style="padding:0 12px; flex-shrink:0;" ${aiChatThinking ? 'disabled' : ''}>➤</button>
    `;
    if (aiAgenImgs.length) {
      const prev = document.createElement('div');
      prev.style.cssText = 'display:flex; gap:6px; margin-bottom:4px;';
      prev.innerHTML = aiAgenImgs.map((g, i) => `<span style="position:relative;"><img src="${g.url}" style="height:42px; border-radius:8px;"><button data-rm="${i}" style="position:absolute; top:-5px; right:-5px; width:16px; height:16px; border-radius:50%; background:#ef4444; color:#fff; border:0; font-size:10px; cursor:pointer;">×</button></span>`).join('');
      prev.onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { aiAgenImgs.splice(+b.dataset.rm, 1); renderPanel(); } };
      chatCard.appendChild(prev);
    }
    chatCard.appendChild(inputRow);
    container.appendChild(chatCard);

    setTimeout(() => {
      const box = document.getElementById('ms-ai-chat-messages');
      if (box) box.scrollTop = box.scrollHeight;
    }, 10);

    const inpEl = inputRow.querySelector('#ms-ai-chat-input');
    const sendBtn = inputRow.querySelector('#ms-ai-chat-send');
    sendBtn.onclick = () => kirimPertanyaanKeAI(inpEl.value);
    const attachBtn = inputRow.querySelector('#ms-ai-chat-attach');
    if (attachBtn) attachBtn.onclick = () => {
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*';
      fi.onchange = async () => { const f = fi.files[0]; if (!f) return; if (aiAgenImgs.length >= 2) return tampilkanToast('Maksimal 2 gambar.', 'warning'); try { aiAgenImgs.push(await agenKecilkanGambar(f)); renderPanel(); } catch (e) { tampilkanToast(e.message, 'error'); } };
      fi.click();
    };
    const micBtn = inputRow.querySelector('#ms-ai-chat-mic');
    if (micBtn) micBtn.onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const rec = new SR(); rec.lang = 'id-ID'; rec.interimResults = false;
      micBtn.style.outline = '2px solid #ef4444';
      rec.onresult = (e) => { inpEl.value = ((inpEl.value + ' ') + e.results[0][0].transcript).trim(); };
      rec.onend = () => { micBtn.style.outline = ''; inpEl.focus(); };
      rec.onerror = () => tampilkanToast('Mikrofon tidak tersedia atau ditolak.', 'warning');
      try { rec.start(); } catch (e) {}
    };
    inpEl.onkeydown = (e) => {
      if (e.key === 'Enter') kirimPertanyaanKeAI(inpEl.value);
    };
  }

  /* TAB 4: PENGATURAN SISTEM, LISENSI & DATABASE */
  function renderTabPengaturan(container) {
    const devId = dapatkanDeviceID();
    const expStr = currentDatabaseExpDate ? formatTanggalIndo(currentDatabaseExpDate) : '-';
    const sisaHari = currentDatabaseExpDate ? hitungSisaHari(currentDatabaseExpDate) : null;
    const isLifetime = /^2099-/.test(String(currentDatabaseExpDate || ''));
    const authUser = dapatkanAuthUser();
    const isLinked = Boolean(cachedServerStatus?.is_linked || cachedServerStatus?.linked || cekStatusTautanLokal(dapatkanUserIdAktif()));

    const updateCard = document.createElement('div');
    updateCard.className = 'ms-bento';
    updateCard.style.cssText = `padding: 12px; margin-bottom: 10px; border-color: ${availableUpdateRelease ? 'rgba(16,185,129,0.5)' : 'var(--ms-border)'};`;
    updateCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <span style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase;">Versi Saat Ini</span>
        <span style="font-size:11px; font-weight:800; font-family:var(--ms-font-mono); color:var(--ms-cyan);">v${escapeHtml(CURRENT_VERSION)}</span>
      </div>
      ${availableUpdateRelease ? `
        <div style="font-size:11.5px; color:var(--ms-emerald); font-weight:700; margin-bottom:8px;">
          ✨ Tersedia versi terbaru: <b>v${escapeHtml(availableUpdateRelease.version)}</b>
        </div>
        <div style="display:flex; gap:6px;">
          <button id="ms-btn-open-update-detail" class="ms-btn ms-btn-emerald" style="flex:1; padding:8px; font-size:11px;">🚀 Lihat & Update Sekarang</button>
        </div>
      ` : `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span style="font-size:11px; color:var(--ms-text-sub);">Status: Versi terbaru terpasang</span>
          <button id="ms-btn-manual-check-update" class="ms-btn ms-btn-ghost" style="padding:5px 9px; font-size:10.5px;">🔄 Cek Update</button>
        </div>
      `}
    `;
    container.appendChild(updateCard);

    const sehatCard = document.createElement('div');
    sehatCard.className = 'ms-bento';
    sehatCard.style.cssText = 'padding: 12px; margin-bottom: 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;';
    sehatCard.innerHTML = `<div><div style="font-size:11.5px; font-weight:800;">🩺 Kesehatan Skrip</div><div style="font-size:10.5px; color:var(--ms-text-muted);">${alertHalamanSIPGN ? '⚠️ Halaman SIPGN terdeteksi berubah' : 'Periksa versi, lisensi, koneksi, & halaman SIPGN'}</div></div><button id="ms-btn-health" class="ms-btn ms-btn-ghost" style="padding:6px 10px; font-size:10.5px;">Periksa</button>`;
    container.appendChild(sehatCard);
    const tiketCard = document.createElement('div');
    tiketCard.className = 'ms-bento';
    tiketCard.style.cssText = 'padding: 12px; margin-bottom: 10px; display:flex; justify-content:space-between; align-items:center; gap:10px;';
    tiketCard.innerHTML = `<div><div style="font-size:11.5px; font-weight:800;">🛟 Pusat Bantuan & Tiket</div><div style="font-size:10.5px; color:var(--ms-text-muted);">Hubungi admin; dibalas saat admin online. Juga lewat support@minduniverse.id</div></div><button id="ms-btn-tiket" class="ms-btn ms-btn-ghost" style="padding:6px 10px; font-size:10.5px;">Buka</button>`;
    container.appendChild(tiketCard);
    tiketCard.querySelector('#ms-btn-tiket').onclick = () => tampilkanModalTiket();
    sehatCard.querySelector('#ms-btn-health').onclick = tampilkanModalKesehatan;

    if (availableUpdateRelease) {
      updateCard.querySelector('#ms-btn-open-update-detail').onclick = tampilkanModalDetailUpdate;
    } else {
      updateCard.querySelector('#ms-btn-manual-check-update').onclick = async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true; btn.textContent = '⏳...';
        const rel = await cekUpdateAplikasiInApp();
        if (rel) {
          tampilkanModalDetailUpdate();
        } else {
          tampilkanToast(`Skrip sudah versi terbaru (v${CURRENT_VERSION}).`, 'success');
          renderPanel();
        }
      };
    }

    const licCard = document.createElement('div');
    licCard.className = 'ms-bento';
    licCard.style.cssText = 'padding:12px; margin-bottom:10px;';
    licCard.innerHTML = `
      <div style="font-size:10px; font-weight:700; color:var(--ms-cyan); text-transform:uppercase; margin-bottom:8px;">🔐 Lisensi & Vault Perangkat</div>
      <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:5px;">
        <span style="color:var(--ms-text-muted);">Akun MindHUB:</span>
        <b style="color:var(--ms-text-main);">@${escapeHtml(authUser?.username || 'User')}</b>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; margin-bottom:5px;">
        <span style="color:var(--ms-text-muted);">Device ID:</span>
        <span id="ms-copy-devid" style="font-family:var(--ms-font-mono); color:var(--ms-amber); font-weight:700; cursor:pointer;" title="Klik untuk salin">${escapeHtml(devId)} 📋</span>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:9px;">
        <span style="color:var(--ms-text-muted);">Masa Aktif:</span>
        <b style="color:var(--ms-emerald);">${expStr}${sisaHari !== null && !isLifetime ? ` (${sisaHari} hari)` : ''}</b>
      </div>
      <div id="ms-link-slot"></div>
    `;
    licCard.querySelector('#ms-copy-devid').onclick = () => {
      navigator.clipboard.writeText(devId);
      tampilkanToast('Device ID disalin!', 'success');
    };

    const linkSlot = licCard.querySelector('#ms-link-slot');
    if (isLinked) {
      linkSlot.innerHTML = `<div style="padding:7.5px; text-align:center; border-radius:9px; background:rgba(16,185,129,0.13); border:1px solid rgba(16,185,129,0.32); color:var(--ms-emerald); font-size:10.5px; font-weight:700;">✓ Perangkat Terenkripsi & Tertaut ke Akun</div>`;
    } else {
      const btnLink = document.createElement('button');
      btnLink.className = 'ms-btn ms-btn-cyan';
      btnLink.style.cssText = 'width:100%; padding:8.5px;';
      btnLink.textContent = '🔗 Tautkan Device ID Ini';
      btnLink.onclick = async () => {
        btnLink.disabled = true; btnLink.textContent = '⏳ Menautkan...';
        try {
          const res = await linkDeviceKeAkun();
          if (res.success) { tampilkanToast('Perangkat berhasil ditautkan!', 'success'); renderPanel(); }
          else { tampilkanToast(res.error || 'Gagal menautkan.', 'error'); btnLink.disabled = false; btnLink.textContent = '🔗 Tautkan Device ID Ini'; }
        } catch (e) {
          tampilkanToast('Error koneksi server.', 'error');
          btnLink.disabled = false; btnLink.textContent = '🔗 Tautkan Device ID Ini';
        }
      };
      linkSlot.appendChild(btnLink);
    }
    const hariAktif = sisaHari !== null ? Math.max(0, sisaHari) : null;
    const akunHero = document.createElement('div');
    akunHero.className = 'ms-bento';
    akunHero.style.cssText = 'padding:18px; margin-bottom:10px; border:0; color:#fff; background:var(--ms-hero); background-size:180% 180%; animation:msBreath 14s ease-in-out infinite; box-shadow:0 24px 40px -22px var(--ms-cyan);';
    akunHero.innerHTML = `
      <div style="font-size:11px; opacity:.8;">Masa aktif lisensi</div>
      <div style="font-size:34px; font-weight:800; letter-spacing:-1px;">${isLifetime ? 'Lifetime' : hariAktif === null ? '-' : `${hariAktif} hari`}</div>
      <div style="font-size:11.5px; opacity:.88;">${isLifetime ? 'Tanpa batas waktu' : `Berakhir ${expStr}`} • v${escapeHtml(CURRENT_VERSION)}</div>`;
    const voucherRow = document.createElement('div');
    voucherRow.style.cssText = 'display:flex; gap:6px; margin-top:8px;';
    voucherRow.innerHTML = `<input class="ms-input" placeholder="KODE VOUCHER" aria-label="Kode voucher"><button class="ms-btn ms-btn-aurora" style="padding:0 16px;">Klaim</button>`;
    voucherRow.querySelector('button').onclick = (e) => klaimVoucherDariPanel(voucherRow.querySelector('input'), e.currentTarget);
    const btnKeluar = document.createElement('button');
    btnKeluar.className = 'ms-btn ms-btn-danger';
    btnKeluar.style.cssText = 'width:100%; padding:9px; margin-top:8px;';
    btnKeluar.textContent = 'Keluar dari akun';
    btnKeluar.onclick = keluarDariAkun;
    licCard.append(voucherRow, btnKeluar);

    const pref = dapatkanUiPref();
    const tampilanCard = document.createElement('div');
    tampilanCard.className = 'ms-bento';
    tampilanCard.style.cssText = 'padding:12px; margin-bottom:10px; display:flex; flex-direction:column; gap:8px;';
    const warna = { ungu: '#5557ea', hijau: '#0b8f6b', merah: '#d6406c', emas: '#b87400' };
    tampilanCard.innerHTML = `
      <div style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase;">Tampilan</div>
      <div class="ms-seg">${['terang', 'gelap', 'otomatis'].map((t) => `<button data-tema="${t}" class="${pref.tema === t ? 'on' : ''}" style="text-transform:capitalize;">${t}</button>`).join('')}</div>
      <div class="ms-seg">${[[false, 'Lega'], [true, 'Ringkas']].map(([v, t]) => `<button data-padat="${v ? 1 : 0}" class="${pref.padat === v ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:700;">Warna aksen<span style="display:flex; gap:9px;">${Object.entries(warna).map(([k, c]) => `<button data-aksen="${k}" aria-label="Aksen ${k}" style="width:22px; height:22px; border-radius:50%; border:0; padding:0; cursor:pointer; background:${c}; outline:${pref.aksen === k ? '2px solid var(--ms-text-main)' : '0'}; outline-offset:2px;"></button>`).join('')}</span></div>`;
    tampilanCard.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.tema) simpanUiPref({ tema: b.dataset.tema });
        else if (b.dataset.aksen) simpanUiPref({ aksen: b.dataset.aksen });
        else simpanUiPref({ padat: b.dataset.padat === '1' });
        renderPanel();
      };
    });

    container.prepend(akunHero, licCard);
    container.appendChild(tampilanCard);

    const speedCard = document.createElement('div');
    speedCard.className = 'ms-bento';
    speedCard.style.cssText = 'padding: 12px; margin-bottom: 10px;';
    const curSpeed = dapatkanTypingSpeedLevel();
    speedCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase;">Kecepatan Ketik Otomatis</span>
        <span id="ms-speed-label" style="font-size:10.5px; font-weight:700; color:var(--ms-cyan);">${formatSpeedText(curSpeed)}</span>
      </div>
      <input id="ms-speed-slider" type="range" min="0" max="75" step="25" value="${curSpeed}" class="ms-range" />
    `;
    const slider = speedCard.querySelector('#ms-speed-slider');
    slider.oninput = (e) => {
      simpanTypingSpeedLevel(e.target.value);
      speedCard.querySelector('#ms-speed-label').textContent = formatSpeedText(e.target.value);
    };
    container.appendChild(speedCard);

    const autoCard = document.createElement('div');
    autoCard.className = 'ms-bento';
    autoCard.style.cssText = 'padding: 12px; margin-bottom: 10px;';
    const isAutoAdvance = dapatkanAutoAdvance();
    const isAutoSync = dapatkanAutoCloudSync();
    const isAiHeal = dapatkanAiAutoHeal();
    const isAutoPorsi = dapatkanAutoPorsiStep2();

    autoCard.innerHTML = `
      <div style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase; margin-bottom:8px;">Otomatisasi Alur, AI & Armada</div>
      <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:8px;">
        <button id="ms-set-auto-advance" class="ms-btn" style="width:100%; padding:8px 10px; justify-content:space-between; background:${isAutoAdvance ? 'color-mix(in srgb, var(--ms-cyan) 16%, transparent)' : 'var(--ms-soft)'}; border-color:${isAutoAdvance ? 'color-mix(in srgb, var(--ms-cyan) 40%, transparent)' : 'var(--ms-border)'}; color:${isAutoAdvance ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
          <span>⏭️ Auto-Advance ke KPM Berikutnya</span><b class="ms-sw" data-on="${isAutoAdvance ? 1 : 0}">${isAutoAdvance ? 'AKTIF' : 'MATI'}</b>
        </button>
        <button id="ms-set-auto-porsi" class="ms-btn" style="width:100%; padding:8px 10px; justify-content:space-between; background:${isAutoPorsi ? 'rgba(16,185,129,0.16)' : 'var(--ms-soft)'}; border-color:${isAutoPorsi ? 'rgba(16,185,129,0.4)' : 'var(--ms-border)'}; color:${isAutoPorsi ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
          <span>🍱 Auto-Isi Porsi saat Langkah 2 Terbuka</span><b class="ms-sw" data-on="${isAutoPorsi ? 1 : 0}">${isAutoPorsi ? 'AKTIF' : 'MATI'}</b>
        </button>
        <button id="ms-set-ai-heal" class="ms-btn" style="width:100%; padding:8px 10px; justify-content:space-between; background:${isAiHeal ? 'color-mix(in srgb, var(--ms-violet) 18%, transparent)' : 'var(--ms-soft)'}; border-color:${isAiHeal ? 'color-mix(in srgb, var(--ms-violet) 45%, transparent)' : 'var(--ms-border)'}; color:${isAiHeal ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
          <span>🧠 AI Fuzzy DOM Selector (Auto-Heal)</span><b class="ms-sw" data-on="${isAiHeal ? 1 : 0}">${isAiHeal ? 'AKTIF' : 'MATI'}</b>
        </button>
        <button id="ms-set-auto-sync" class="ms-btn" style="width:100%; padding:8px 10px; justify-content:space-between; background:${isAutoSync ? 'rgba(16,185,129,0.16)' : 'var(--ms-soft)'}; border-color:${isAutoSync ? 'rgba(16,185,129,0.4)' : 'var(--ms-border)'}; color:${isAutoSync ? 'var(--ms-text-main)' : 'var(--ms-text-muted)'};">
          <span>☁️ Auto-Save Cloud Sync (Realtime)</span><b class="ms-sw" data-on="${isAutoSync ? 1 : 0}">${isAutoSync ? 'AKTIF' : 'MATI'}</b>
        </button>
      </div>
      <button id="ms-open-fleet-master" class="ms-btn ms-btn-ghost" style="width:100%; padding:8px; color:var(--ms-cyan);">🚚 Kelola Master Kurir & Armada (${muatMasterArmada().length})</button>
    `;
    autoCard.querySelector('#ms-set-auto-advance').onclick = () => {
      simpanAutoAdvance(!isAutoAdvance);
      tampilkanToast(`Auto-Advance KPM ${!isAutoAdvance ? 'diaktifkan' : 'dimatikan'}.`, 'info');
      renderPanel();
    };
    autoCard.querySelector('#ms-set-auto-porsi').onclick = () => {
      simpanAutoPorsiStep2(!isAutoPorsi);
      porsiMasalUrlTerakhir = '';
      tampilkanToast(`Auto-isi porsi Langkah 2 ${!isAutoPorsi ? 'diaktifkan' : 'dimatikan'}.`, 'info');
      renderPanel();
    };
    autoCard.querySelector('#ms-set-ai-heal').onclick = () => {
      simpanAiAutoHeal(!isAiHeal);
      tampilkanToast(`AI Fuzzy DOM Selector ${!isAiHeal ? 'diaktifkan' : 'dimatikan'}.`, 'info');
      renderPanel();
    };
    autoCard.querySelector('#ms-set-auto-sync').onclick = () => {
      simpanAutoCloudSync(!isAutoSync);
      if (!isAutoSync) jadwalkanAutoCloudSync(dataPenugasan);
      tampilkanToast(`Auto-Save Cloud Sync ${!isAutoSync ? 'diaktifkan' : 'dimatikan'}.`, 'info');
      renderPanel();
    };
    autoCard.querySelector('#ms-open-fleet-master').onclick = () => tampilkanModalMasterArmada(() => renderPanel());
    container.appendChild(autoCard);

    const backupCard = document.createElement('div');
    backupCard.className = 'ms-bento';
    backupCard.style.cssText = 'padding: 12px;';
    backupCard.innerHTML = `
      <div style="font-size:10px; font-weight:700; color:var(--ms-text-muted); text-transform:uppercase; margin-bottom:8px;">Sinkronisasi & Backup Database</div>
      <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px;">
        <button id="ms-btn-backup-json" class="ms-btn ms-btn-ghost" style="padding:8px 4px; font-size:10.5px;">💾 JSON</button>
        <button id="ms-btn-import-json" class="ms-btn ms-btn-ghost" style="padding:8px 4px; font-size:10.5px;">📂 File</button>
        <button id="ms-btn-import-cloud" class="ms-btn ms-btn-primary" style="padding:8px 4px; font-size:10.5px;">☁️ Cloud</button>
      </div>
      <input type="file" id="ms-input-backup-file" accept=".json,application/json" style="display:none;" />
    `;
    const fileInput = backupCard.querySelector('#ms-input-backup-file');
    backupCard.querySelector('#ms-btn-backup-json').onclick = downloadBackupData;
    backupCard.querySelector('#ms-btn-import-json').onclick = () => fileInput.click();
    fileInput.onchange = (e) => importBackupData(e.target.files?.[0]);
    backupCard.querySelector('#ms-btn-import-cloud').onclick = () => {
      tampilkanModalKonfirmasiModern('Pulihkan dari Cloud?', 'Data KPM saat ini akan digantikan oleh backup dari server.', importCloudData);
    };
    container.appendChild(backupCard);
  }

  /* ============================================================================
   * 11. VALIDASI SERVER, KEYBOARD SHORTCUTS (CTRL+K) & PEMANTAU PERUBAHAN HALAMAN
   * ============================================================================ */
  function cekStatusLisensiDariDatabase() {
    return new Promise((resolve, reject) => {
      const devId = dapatkanDeviceID();
      const token = dapatkanAuthToken();
      const headers = { 'Cache-Control': 'no-cache, no-store' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      msXhr({
        method: 'GET',
        url: `${getVercelApiUrl()}?action=check_status&device_id=${encodeURIComponent(devId)}&_t=${Date.now()}`,
        headers,
        onload: (res) => {
          try {
            const data = JSON.parse(res.responseText);
            cachedServerStatus = data;
            if (data && data.sppg_name) {
              secureSetGM(SPPG_NAME_KEY, data.sppg_name);
              localStorage.setItem(SPPG_NAME_KEY, data.sppg_name);
            }
            const userIdAktif = dapatkanUserIdAktif();
            if (userIdAktif && (data.is_linked === true || data.linked === true || (data.user_id && String(data.user_id) === String(userIdAktif)))) {
              simpanStatusTautanLokal(userIdAktif, true);
            }
            resolve(data);
          } catch (e) {
            reject('Respon server tidak valid.');
          }
        },
        onerror: () => reject('Gagal terhubung ke server verifikasi.')
      });
    });
  }

  function mulaiPemantauStatusRealTime() {
    if (intervalMonitorLisensi) clearInterval(intervalMonitorLisensi);
    intervalMonitorLisensi = setInterval(async () => {
      try {
        const res = await cekStatusLisensiDariDatabase();
        const statusDB = (res.status || '').toLowerCase();
        if (statusDB === 'revoked' || statusDB === 'hold' || statusDB === 'expired') {
          clearInterval(intervalMonitorLisensi);
          const panel = document.getElementById('sipgn-autofill-panel');
          if (panel) panel.remove();
          tampilkanModalStatusSitus('Sesi Dihentikan', 'Perubahan status lisensi terdeteksi oleh sistem.', statusDB);
        }
      } catch (e) {}
    }, 60000);
  }

  function muatUlangStateLokal() {
    dataPenugasan = muatData();
    indexTerpilih = dataPenugasan.length > 0 ? 0 : -1;
    catatAktivitas('Memuat ulang vault data KPM', 'info');
  }

  // Auto-isi porsi Langkah 2 (hanya jika toggle aktif; sekali per URL)
  async function jalankanAutoPorsiStep2JikaPerlu() {
    if (!cekHalamanPorsiMasal() || !dapatkanAutoPorsiStep2()) return;
    if (isAutomating || porsiMasalUrlTerakhir === location.href) return;

    // Tunggu kartu KPM pertama muncul (halaman step 2 selesai render)
    const pertama = dataPenugasan.find((d) => hitungTotalPorsi(d) > 0);
    if (!pertama) return;
    const siap = await tungguElemen(() => cariKartuKPM(pertama.sekolah), 4000, 250);
    if (!siap || !cekHalamanPorsiMasal() || isAutomating) return;

    porsiMasalUrlTerakhir = location.href;
    await isiPorsiMasalStep2(true);
  }

  function mulaiJalankanSkrip() {
    isScriptInitialized = true;
    muatUlangStateLokal();
    renderPanel();
    if (cekHalamanTugasBaru()) aturCheckboxKurirMBG();
    mulaiPemantauStatusRealTime();
    setTimeout(() => { cekUpdateAplikasiInApp(); }, 1800);
    setTimeout(() => { jalankanAutoPorsiStep2JikaPerlu(); }, 900);
    setInterval(() => { try { const n = new Date(), k = 'ms_ai_sore_tgl'; if (n.getHours() >= 16 && n.getHours() < 20 && dataPenugasan.length && localStorage.getItem(k) !== hariIniWIB()) { localStorage.setItem(k, hariIniWIB()); tampilkanToast('🌇 <b>Evaluasi sore siap.</b> Buka tab ✨ AI → 🌇 Evaluasi Hari.', 'info', 6000); } } catch (e) {} }, 60000);
    setTimeout(() => { try { const k = 'ms_ai_briefing_tgl'; if (dataPenugasan.length && localStorage.getItem(k) !== hariIniWIB()) { localStorage.setItem(k, hariIniWIB()); tampilkanToast('🌅 <b>Briefing AI hari ini siap.</b> Buka tab ✨ AI → 🌅 Briefing Hari Ini.', 'info'); } } catch (e) {} }, 3500);

    if (!pemantauHalamanAktif) {
      pemantauHalamanAktif = true;
      let urlTerakhir = location.href;
      let judulFormTerakhir = '';
      let renderDebounce = null;

      new MutationObserver(() => {
        if (!isScriptInitialized) return;

        const panelAda = Boolean(document.getElementById('sipgn-autofill-panel') || document.getElementById('sipgn-fab-trigger'));
        const labelAktif = [...document.querySelectorAll('label')]
          .filter((el) => !el.closest('#sipgn-autofill-panel') && el.offsetParent !== null)
          .map((el) => el.textContent.trim())
          .join('|');

        if (location.href !== urlTerakhir || labelAktif !== judulFormTerakhir || !panelAda) {
          urlTerakhir = location.href;
          judulFormTerakhir = labelAktif;
          clearTimeout(renderDebounce);
          renderDebounce = setTimeout(() => {
            if (!isAutomating && !document.getElementById('sipgn-kpm-form-modal')) {
              if (cekHalamanTugasBaru()) aturCheckboxKurirMBG();
              renderPanel();
              jalankanAutoPorsiStep2JikaPerlu();
            }
          }, 250);
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  async function inialisasiSistem() {
    if (sedangInisialisasi) return;
    sedangInisialisasi = true;

    try {
      const loader = tampilkanLoadingScreen(() => {
        if (!dapatkanNamaSPPG()) {
          tampilkanModalWelcomeSPPG(() => mulaiJalankanSkrip());
        } else {
          mulaiJalankanSkrip();
        }
      });

      loader.updateProgress(25, 'Memeriksa sesi autentikasi MindHUB...');
      const tokenTersimpan = dapatkanAuthToken();

      if (!tokenTersimpan || !cekValiditasJWT(tokenTersimpan)) {
        hapusAuthSession();
        const splashOverlay = document.getElementById('sipgn-splash-loading');
        if (splashOverlay) splashOverlay.remove();
        sedangInisialisasi = false;
        tampilkanModalLoginMindHUB(() => inialisasiSistem());
        return;
      }

      loader.updateProgress(55, 'Memverifikasi integritas perangkat & status lisensi...');
      const resDB = await cekStatusLisensiDariDatabase();
      const statusDB = (resDB.status || '').toLowerCase();

      if (statusDB === 'unregistered' || statusDB === 'not_found' || resDB.registered === false) {
        const userIdAktif = dapatkanUserIdAktif();
        const sudahTertautLokal = cekStatusTautanLokal(userIdAktif);
        const sudahTertautServer = resDB.is_linked === true || resDB.linked === true || (userIdAktif && resDB.user_id && String(resDB.user_id) === String(userIdAktif));

        if (sudahTertautLokal || sudahTertautServer) {
          if (userIdAktif) simpanStatusTautanLokal(userIdAktif, true);
          loader.updateProgress(100, 'Perangkat terverifikasi. Mengalihkan...');
          loader.siapLanjut();
          sedangInisialisasi = false;
          return;
        }

        const splashOverlay = document.getElementById('sipgn-splash-loading');
        if (splashOverlay) splashOverlay.remove();
        sedangInisialisasi = false;

        const overlayLink = buatOverlayModal('sipgn-link-device-modal');
        const authUser = dapatkanAuthUser();
        const devId = dapatkanDeviceID();
        overlayLink.innerHTML = `
          <div class="ms-aurora-shell ms-modal-box" style="padding: 26px 22px; border-radius: 24px; width: 410px; max-width: 92vw; text-align: center;">
            ${htmlLangkah(1)}
            <div style="font-size: 32px; margin-bottom: 10px;">🔗</div>
            <h3 style="margin: 0 0 6px; font-size: 17px; font-weight: 800;">Aktivasi Perangkat Baru</h3>
            <p style="font-size: 12px; color: var(--ms-text-muted); margin: 0 0 14px; line-height: 1.5;">
              Tautkan perangkat ini ke akun <b>@${escapeHtml(authUser?.username || 'MindHUB')}</b> untuk mengaktifkan lisensi.
            </p>
            <div class="ms-bento" style="padding: 10px; margin-bottom: 14px; font-family: var(--ms-font-mono); font-size: 12px; color: var(--ms-amber); font-weight: 700;">
              ${devId}
            </div>
            <div id="sipgn-link-feedback" style="font-size: 11px; min-height: 16px; margin-bottom: 10px; font-weight: 600;"></div>
            <button id="sipgn-btn-confirm-link" class="ms-btn ms-btn-aurora" style="width: 100%; padding: 12px; margin-bottom: 8px;">🔗 Tautkan & Aktifkan Sekarang</button>
            <button id="sipgn-btn-logout-link" class="ms-btn ms-btn-ghost" style="width: 100%; padding: 9px; font-size: 11px;">🚪 Ganti Akun</button>
          </div>
        `;
        bantuAppendKeBody(overlayLink);
        document.getElementById('sipgn-btn-logout-link').onclick = () => { hapusAuthSession(); overlayLink.remove(); inialisasiSistem(); };
        document.getElementById('sipgn-btn-confirm-link').onclick = async (e) => {
          const btn = e.currentTarget;
          const fb = document.getElementById('sipgn-link-feedback');
          btn.disabled = true; btn.textContent = '⏳ Menautkan...';
          try {
            const res = await linkDeviceKeAkun();
            if (res.success) {
              fb.style.color = 'var(--ms-emerald)'; fb.textContent = 'Perangkat berhasil ditautkan!';
              setTimeout(() => { overlayLink.remove(); inialisasiSistem(); }, 400);
            } else {
              fb.style.color = 'var(--ms-rose)'; fb.textContent = res.error || 'Gagal menautkan perangkat.';
              btn.disabled = false; btn.textContent = '🔗 Tautkan & Aktifkan Sekarang';
            }
          } catch (err) {
            fb.style.color = 'var(--ms-rose)'; fb.textContent = typeof err === 'string' ? err : 'Gagal menghubungi server.';
            btn.disabled = false; btn.textContent = '🔗 Tautkan & Aktifkan Sekarang';
          }
        };
        return;
      }

      if (statusDB === 'revoked') {
        const splashOverlay = document.getElementById('sipgn-splash-loading');
        if (splashOverlay) splashOverlay.remove();
        sedangInisialisasi = false;
        tampilkanModalStatusSitus('Akses Diblokir', resDB.message || 'Lisensi perangkat ini telah dicabut oleh Administrator.', 'revoked');
        return;
      }

      if (statusDB === 'hold') {
        const splashOverlay = document.getElementById('sipgn-splash-loading');
        if (splashOverlay) splashOverlay.remove();
        sedangInisialisasi = false;
        tampilkanModalStatusSitus('Lisensi Ditangguhkan', resDB.message || 'Lisensi perangkat sedang dalam status Hold.', 'hold');
        return;
      }

      if (statusDB === 'expired') {
        const splashOverlay = document.getElementById('sipgn-splash-loading');
        if (splashOverlay) splashOverlay.remove();
        sedangInisialisasi = false;
        tampilkanModalStatusSitus('Masa Aktif Habis', 'Masa berlaku lisensi telah berakhir. Silakan klaim voucher perpanjangan atau perbarui melalui MindHUB.', 'expired');
        return;
      }

      if (resDB.exp_date) {
        currentDatabaseExpDate = resDB.exp_date;
        secureSetGM(LICENSE_STORAGE_KEY, buatLicenseKey(resDB.exp_date, dapatkanDeviceID(), 'Synced'));
      }

      loader.updateProgress(100, 'Autentikasi sukses. Mengalihkan...');
      loader.siapLanjut();
      sedangInisialisasi = false;
    } catch (err) {
      sedangInisialisasi = false;
      const statusEl = document.getElementById('sipgn-splash-status');
      const retryBtn = document.getElementById('sipgn-btn-splash-retry');
      if (statusEl) { statusEl.textContent = typeof err === 'string' ? err : 'Gagal memverifikasi server.'; statusEl.style.color = 'var(--ms-rose)'; }
      if (retryBtn) { retryBtn.style.display = 'inline-flex'; retryBtn.onclick = () => { document.getElementById('sipgn-splash-loading')?.remove(); inialisasiSistem(); }; }
    }
  }

  /* ============================================================================
   * 12. PROTEKSI ANTI-COPY / KLIK KANAN & SHORTCUT KEYBOARD (CTRL+K / ESC)
   * ============================================================================ */
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest && (e.target.closest('#sipgn-autofill-panel') || e.target.closest('.ms-ui-root'))) {
      e.preventDefault();
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey || e.altKey) && String(e.key || '').toLowerCase() === 'k') {
      if (isScriptInitialized) {
        e.preventDefault();
        tampilkanCommandPalette();
      }
    }
    if (e.key === 'Escape') {
      const cmd = document.getElementById('sipgn-command-palette');
      if (cmd) cmd.remove();
    }
  });

  try { mulaiPemantauHalamanSIPGN(); } catch (e) {}
  try { mulaiPengingatDini(); } catch (e) {}
  try { _lastSnap = JSON.stringify(dataPenugasan); } catch (e) {}

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inialisasiSistem);
  } else {
    inialisasiSistem();
  }
})();
