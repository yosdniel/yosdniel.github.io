// Alur hari-H, pertunjukan live interaktif, laporan hasil, riwayat, dan penghargaan
import * as THREE from 'three';
import { createShowAudio } from './showAudio.js?v=32';

const PHASES = [
  { at: 0, name: 'Gate Dibuka', note: 'Penonton mulai memadati venue', boost: 0, shot: 'overview' },
  { at: 14, name: 'Opening Act', note: 'Panaskan suasana!', boost: 4, shot: 'crowd' },
  { at: 40, name: 'Headliner', note: 'Bintang utama naik panggung', boost: 9, shot: 'stage' },
  { at: 82, name: 'Encore', note: 'Lagu penutup, habiskan semuanya!', boost: 7, shot: 'stage' }
];

const ACTIONS = [
  { id: 'greet', label: '🙌 Sapa Penonton', gain: 3, wait: 9 },
  { id: 'sing', label: '🎶 Sing-Along', gain: 5, wait: 16, from: 14 },
  { id: 'pyro', label: '🔥 Tembak Pyro', gain: 4, wait: 12, from: 14 },
  { id: 'finale', label: '🎆 Grand Finale', gain: 12, wait: 999, from: 82 }
];

const INCIDENTS = [
  { title: 'Hujan mulai turun', description: 'Penonton mencari tempat berteduh.', mitigation_cost: 3500000, euphoria_bonus: 8, outdoorOnly: true },
  { title: 'Daya listrik tidak stabil', description: 'Genset cadangan perlu segera dinyalakan.', mitigation_cost: 4000000, euphoria_bonus: 7 },
  { title: 'Antrean masuk menumpuk', description: 'Tambahan petugas gate dibutuhkan.', mitigation_cost: 1500000, euphoria_bonus: 6 },
  { title: 'Mikrofon vokalis bermasalah', description: 'Kru harus mengganti perangkat sekarang.', mitigation_cost: 2000000, euphoria_bonus: 7 }
];

const ACHIEVEMENTS = [
  { id: 'debut', name: 'Debut Panggung', reward: 5000000, test: () => true },
  { id: 'soldout', name: 'Sold Out!', reward: 15000000, test: (r) => r.fill >= 0.99 },
  { id: 'perfect', name: 'Konser Bintang Lima', reward: 25000000, test: (r) => r.stars === 5 },
  { id: 'calm', name: 'Manajer Krisis', reward: 10000000, test: (r) => r.incidents >= 2 && r.ignored === 0 },
  { id: 'veteran', name: 'Promotor Veteran', reward: 50000000, test: (r) => r.concertNo >= 5 }
];

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function installConcertShow(app) {
  const original = {
    boot: app.bootAgencySession,
    dayAdvanced: app._onInGameDayAdvanced,
    advanceDay: app.advanceDay,
    finish: app.finishLiveConcert,
    updateHUD: app.updateHUD
  };
  const audio = createShowAudio();
  let overlay = null;
  let show = null;
  let resumeScale = 1;

  const money = (n) => app.formatIDR(n);
  const schedule = () => (app.state.mgmt && app.state.mgmt.concertSchedule) || {};
  const isDue = () => Boolean(schedule().isPlanned && app.state.mgmt.inGameDay >= schedule().targetShowDay);
  const setSpeed = (n) => {
    app.mgmt.setTimeScale(n);
    app._highlightTimeScaleButtons(n);
  };
  const close = () => {
    if (overlay) overlay.remove();
    overlay = null;
  };
  const open = (html) => {
    close();
    overlay = el(`<div class="show-modal" role="dialog" aria-modal="true"><div class="show-card">${html}</div></div>`);
    document.body.appendChild(overlay);
    return overlay;
  };
  const on = (root, name, fn) => root.querySelector(`[data-act="${name}"]`)?.addEventListener('click', fn);

  // Tombol konser mengambang: tidak pernah tertutup panel
  const fab = el('<button type="button" id="concert-fab" class="concert-fab" hidden></button>');
  document.body.appendChild(fab);
  fab.addEventListener('click', () => briefing());

  function refreshFab() {
    const s = schedule();
    const lineup = app.state.concert.lineupIds.length;
    fab.hidden = !app.agency || app.isLive || (!s.isPlanned && !lineup);
    const left = s.isPlanned ? Math.max(0, s.targetShowDay - app.state.mgmt.inGameDay) : null;
    fab.classList.toggle('due', isDue());
    fab.textContent = isDue() ? '🎤 HARI-H! Mulai Konser'
      : left !== null ? `📅 H-${left} • Persiapan Konser` : '🎤 Mulai Konser';
  }

  function resumeTime() {
    close();
    setSpeed(resumeScale);
    refreshFab();
  }

  function briefing() {
    if (app.isLive || !app.agency) return;
    if (!overlay && app.mgmt.timeScale !== 0) resumeScale = app.mgmt.timeScale ?? 1;
    setSpeed(0);
    const c = app.state.concert;
    const venue = app.getSelectedVenue();
    const lineup = app.getLineupArtists();
    const s = schedule();
    const gear = ['stageEqId', 'soundEqId', 'lightEqId', 'fxEqId'].filter((k) => c[k]).length;
    const riders = (app.state.mgmt.contracts || []).flatMap((x) => (x.status === 'ACTIVE' ? x.riders || [] : [])).filter((r) => !r.fulfilled).length;
    const row = (ok, label, value) => `<li><span>${ok ? '✅' : '⚠️'} ${label}</span><b>${value}</b></li>`;
    const root = open(`
      <div class="show-kicker">${isDue() ? 'HARI-H' : s.isPlanned ? 'PERSIAPAN' : 'KONSER LANGSUNG'}</div>
      <h2>${esc(s.concertName || 'Konser ' + app.agency.agency_name)}</h2>
      <p class="show-sub">${esc(venue.name)}</p>
      <ul class="show-list">
        ${row(lineup.length, 'Line-up', lineup.length ? lineup.map((a) => esc(a.name)).join(', ') : 'Belum ada artis')}
        ${row(c.ticketsSold > 0, 'Tiket terjual', `${c.ticketsSold} / ${Number(venue.capacity) || 0}`)}
        ${row(gear >= 2, 'Peralatan', `${gear} / 4 terpasang`)}
        ${row(!riders, 'Rider artis', riders ? `${riders} belum dipenuhi` : 'Lengkap')}
        ${row(c.hype >= 40, 'Hype', `${Math.round(c.hype)}%`)}
      </ul>
      <div class="show-buttons">
        <button data-act="go" class="primary" ${lineup.length ? '' : 'disabled'}>${isDue() || !s.isPlanned ? 'Buka Gate & Mulai' : 'Mulai Lebih Awal'}</button>
        ${lineup.length ? '' : '<button data-act="artists">Pilih Artis</button>'}
        ${isDue() ? '<button data-act="postpone">Tunda 3 Hari</button><button data-act="cancel" class="danger">Batalkan Konser</button>' : '<button data-act="later">Nanti</button>'}
      </div>
      ${isDue() ? `<p class="show-fine">Tunda: biaya ${money(postponeFee())} dan hype -8. Batal: tiket dikembalikan dan reputasi -0.30.</p>` : ''}`);
    on(root, 'go', runShow);
    on(root, 'later', resumeTime);
    on(root, 'artists', () => {
      close();
      app.activeTab = 'artists';
      app.renderActiveTab();
      app._refreshIcons();
    });
    on(root, 'postpone', postpone);
    on(root, 'cancel', cancel);
  }

  const postponeFee = () => Math.round((Number(app.getSelectedVenue().rental_cost) || 0) * 0.1);

  function postpone() {
    const fee = postponeFee();
    if (app.state.cash < fee) {
      app.showToast('Kas tidak cukup untuk menunda konser.', 'error');
      return;
    }
    app.state.cash -= fee;
    app.state.concert.hype = Math.max(5, app.state.concert.hype - 8);
    schedule().targetShowDay = app.state.mgmt.inGameDay + 3;
    schedule().daysRemaining = app.state.concert.daysRemaining = 3;
    app.showToast('Konser ditunda 3 hari.', 'warning');
    resumeTime();
    app.syncAndRefresh();
  }

  function ticketIncome() {
    const net = 1 - [0.2, 0.1, 0.05, 0][app.state.portalLevel || 0];
    return Math.round(app.state.concert.ticketsSold * app.state.concert.ticketPrice * net);
  }

  function cancel() {
    if (!window.confirm('Batalkan konser? Uang tiket dikembalikan dan reputasi turun.')) return;
    const c = app.state.concert;
    app.state.cash -= ticketIncome();
    app.state.reputation = Math.max(1, app.state.reputation - 0.3);
    app.state.activeProposal = null;
    app.state.mgmt.contracts = [];
    app.state.mgmt.concertSchedule = { isPlanned: false, concertName: '', venueId: null, targetShowDay: null, daysRemaining: null };
    app.mgmt.autoSwitchedH7 = false;
    Object.assign(c, { lineupIds: [], sponsorIds: [], ticketsSold: 0, hype: 15 });
    app.showToast('Konser dibatalkan.', 'warning');
    resumeTime();
    app.syncAndRefresh();
  }

  const setLive = (live) => {
    for (const b of [app.venueBuilder, app.production, app.charBuilder]) b.isLiveMode = live;
    document.body.classList.toggle('show-live', live);
  };

  function shot(name) {
    const sm = app.sceneManager;
    const b = sm.bounds;
    if (!b) return;
    const front = b.stageZ + b.stageD / 2;
    const w = b.stageW;
    const shots = {
      overview: [[0, b.arenaD * 0.36, b.arenaD * 0.62], [0, 2, b.stageZ * 0.5]],
      stage: [[0, b.stageY + 2.2, front + w * 0.5], [0, b.stageY + 1.2, b.stageZ]],
      close: [[w * 0.16, b.stageY + 1.9, front + 3.2], [0, b.stageY + 1.2, b.stageZ]],
      left: [[-w * 0.65, b.stageY + 3.4, front + w * 0.28], [0, b.stageY + 1, b.stageZ]],
      right: [[w * 0.65, b.stageY + 3.4, front + w * 0.28], [0, b.stageY + 1, b.stageZ]],
      crowd: [[b.arenaW * 0.28, 4.2, b.arenaD * 0.34], [0, 2.4, b.stageZ]],
      band: [[-w * 0.2, b.stageY + 4.5, front + 4], [0, b.stageY + 0.8, b.stageZ - 1]]
    };
    const [pos, look] = shots[name] || shots.overview;
    sm._camTargetPos = sm._keepInside(new THREE.Vector3(...pos));
    sm._ctrlTargetPos = new THREE.Vector3(...look);
  }

  function runShow() {
    if (app.isLive || !app.state.concert.lineupIds.length) return;
    close();
    app.isLive = true;
    setSpeed(0);
    app.switchViewMode('VENUE', false);
    setLive(true);
    refreshFab();

    const lineup = app.getLineupArtists();
    const buff = app.mgmt.getTotalBuff(app.state.mgmt, 'SHOW_QUALITY') * 100;
    const riders = (app.state.mgmt.contracts || []).flatMap((x) => (x.status === 'ACTIVE' ? x.riders || [] : [])).filter((r) => !r.fulfilled).length;
    const gear = ['stageEqId', 'soundEqId', 'lightEqId', 'fxEqId'].filter((k) => app.state.concert[k]).length;
    const start = clamp(Math.round(34 + app.state.concert.hype * 0.28 + gear * 4 + buff - riders * 5), 15, 80);

    const hud = el(`
      <div class="show-hud">
        <div class="show-top">
          <div><span class="live-dot"></span> <b data-ref="phase"></b><small data-ref="note"></small></div>
          <div class="show-tools">
            <button data-act="cine" aria-pressed="true">🎬 Sinematik</button>
            <button data-act="sound">${audio.muted ? '🔇' : '🔊'}</button>
            <button data-act="skip">Lewati ⏭</button>
          </div>
        </div>
        <div class="show-bar"><i data-ref="progress"></i></div>
        <div class="show-euphoria"><span>Euforia</span><div class="show-bar hot"><i data-ref="euphoria"></i></div><b data-ref="value"></b></div>
        <div class="show-incident" data-ref="incident" hidden></div>
        <div class="show-actions">${ACTIONS.map((a) => `<button data-act="${a.id}">${a.label}<small></small></button>`).join('')}</div>
      </div>`);
    document.body.appendChild(hud);
    const ref = (n) => hud.querySelector(`[data-ref="${n}"]`);

    show = { hud, progress: 0, euphoria: start, total: 0, ticks: 0, phase: -1, cine: true, cooldown: {}, incident: null, incidents: 0, ignored: 0, spent: 0, nextShot: 0 };
    const s = show;
    const userCamera = () => {
      s.cine = false;
      hud.querySelector('[data-act="cine"]').setAttribute('aria-pressed', 'false');
    };
    app.sceneManager.controls.addEventListener('start', userCamera);
    s.cleanup = () => app.sceneManager.controls.removeEventListener('start', userCamera);

    on(hud, 'cine', (e) => {
      s.cine = !s.cine;
      s.nextShot = 0;
      e.currentTarget.setAttribute('aria-pressed', String(s.cine));
    });
    on(hud, 'sound', (e) => {
      const button = e.currentTarget;
      button.textContent = audio.toggle() ? '🔇' : '🔊';
    });
    on(hud, 'skip', () => {
      while (show === s) tick(true);
    });
    ACTIONS.forEach((a) => on(hud, a.id, () => {
      if (s.cooldown[a.id] > 0 || s.progress < (a.from || 0)) return;
      s.cooldown[a.id] = a.wait;
      s.euphoria = clamp(s.euphoria + a.gain, 0, 100);
      audio.cheer();
      if (a.id === 'pyro' || a.id === 'finale') app.venueBuilder.triggerPyro();
      paint();
    }));

    function paint() {
      const p = PHASES[Math.max(0, s.phase)];
      ref('phase').textContent = p.name;
      ref('note').textContent = p.note;
      ref('progress').style.width = s.progress + '%';
      ref('euphoria').style.width = s.euphoria + '%';
      ref('value').textContent = Math.round(s.euphoria) + '%';
      ACTIONS.forEach((a) => {
        const b = hud.querySelector(`[data-act="${a.id}"]`);
        const locked = s.progress < (a.from || 0);
        const wait = s.cooldown[a.id] || 0;
        b.disabled = locked || wait > 0;
        b.querySelector('small').textContent = locked ? 'terkunci' : wait > 500 ? 'terpakai' : wait > 0 ? `${Math.ceil(wait * 0.7)} dtk` : 'siap';
      });
    }

    function endIncident(handled) {
      const inc = s.incident;
      if (!inc) return;
      if (handled) {
        const cost = Number(inc.data.mitigation_cost) || 0;
        if (app.state.cash < cost) {
          app.showToast('Kas tidak cukup.', 'error');
          return;
        }
        app.state.cash -= cost;
        s.spent += cost;
        s.euphoria = clamp(s.euphoria + (Number(inc.data.euphoria_bonus) || 6), 0, 100);
      } else {
        s.ignored += 1;
        s.euphoria = clamp(s.euphoria - 12, 0, 100);
      }
      s.incident = null;
      ref('incident').hidden = true;
      paint();
    }

    function startIncident() {
      const outdoor = !app.sceneManager.bounds?.room;
      const master = (app.master.events || []).filter((e) => e.event_scope === 'LIVE_INCIDENT');
      const pool = master.concat(INCIDENTS.filter((i) => outdoor || !i.outdoorOnly));
      const data = pool[Math.floor(Math.random() * pool.length)];
      s.incident = { data, left: 14 };
      s.incidents += 1;
      const box = ref('incident');
      box.hidden = false;
      box.innerHTML = `<div><b>⚠️ ${esc(data.title)}</b><span>${esc(data.description)}</span></div>
        <button data-act="fix">Tangani ${money(data.mitigation_cost)}</button><button data-act="skipinc">Abaikan</button><div class="show-bar"><i data-ref="timer"></i></div>`;
      on(box, 'fix', () => endIncident(true));
      on(box, 'skipinc', () => endIncident(false));
    }

    function tick(skipping) {
      if (show !== s) return;
      s.progress = Math.min(100, s.progress + 1);
      s.ticks += 1;
      const index = PHASES.reduce((found, p, i) => (s.progress >= p.at ? i : found), 0);
      if (index !== s.phase) {
        s.phase = index;
        s.euphoria = clamp(s.euphoria + PHASES[index].boost, 0, 100);
        s.nextShot = 0;
        if (index > 0) {
          app.venueBuilder.triggerPyro();
          audio.cheer();
        }
      }
      s.euphoria = clamp(s.euphoria - 0.32 + (Math.random() - 0.5) * 0.5, 0, 100);
      s.total += s.euphoria;
      Object.keys(s.cooldown).forEach((k) => { s.cooldown[k] = Math.max(0, s.cooldown[k] - 1); });

      if (s.incident) {
        s.incident.left -= 1;
        const bar = ref('timer');
        if (bar) bar.style.width = (s.incident.left / 14) * 100 + '%';
        if (s.incident.left <= 0) endIncident(false);
      } else if (!skipping && (s.progress === 28 || s.progress === 63) && Math.random() > Math.min(0.8, app.mgmt.getTotalBuff(app.state.mgmt, 'INCIDENT_REDUCE'))) {
        startIncident();
      }

      if (s.cine && !skipping && s.ticks >= s.nextShot) {
        const list = ['stage', 'left', 'close', 'crowd', 'band', 'right', 'overview'];
        shot(s.nextShot === 0 ? PHASES[s.phase].shot : list[Math.floor(Math.random() * list.length)]);
        s.nextShot = s.ticks + 9;
      }
      audio.intensity(s.euphoria / 100, s.phase);
      paint();
      if (s.progress >= 100) finishShow();
    }

    audio.start(lineup[0] && lineup[0].genre);
    tick();
    app.liveTimer = setInterval(() => tick(), 700);
  }

  function finishShow() {
    const s = show;
    show = null;
    clearInterval(app.liveTimer);
    s.cleanup();
    s.hud.remove();
    audio.stop();
    setLive(false);

    const c = app.state.concert;
    const venue = app.getSelectedVenue();
    const lineup = app.getLineupArtists();
    const score = clamp(Math.round((s.total / s.ticks) * 0.65 + s.euphoria * 0.35), 0, 100);
    const stars = score >= 82 ? 5 : score >= 68 ? 4 : score >= 52 ? 3 : score >= 35 ? 2 : 1;
    const sold = c.ticketsSold;
    const mood = score / 100;
    const merch = Math.round(sold * mood * 0.18 * 85000);
    const food = Math.round(sold * (0.35 + mood * 0.4) * 22000);
    const report = {
      name: schedule().concertName || 'Konser ' + app.agency.agency_name,
      venue: venue.name, day: app.state.mgmt.inGameDay, score, stars, sold,
      fill: sold / Math.max(1, Number(venue.capacity)), incidents: s.incidents, ignored: s.ignored,
      tickets: ticketIncome(), merch, food, spent: s.spent,
      concertNo: (app.state.completedConcerts || 0) + 1
    };

    app.state.cash += merch + food;
    const owned = (app.state.achievements = app.state.achievements || []);
    const unlocked = ACHIEVEMENTS.filter((a) => !owned.includes(a.id) && a.test(report));
    unlocked.forEach((a) => {
      owned.push(a.id);
      app.state.cash += a.reward;
    });
    app.state.concertHistory = [{ name: report.name, venue: report.venue, day: report.day, stars, score, sold }]
      .concat(app.state.concertHistory || []).slice(0, 12);

    app.isLive = false;
    original.finish.call(app, score);
    showReport(report, unlocked, lineup);
  }

  function showReport(r, unlocked, lineup) {
    const star = lineup[0] ? lineup[0].name : 'Artisnya';
    const comments = [
      r.stars >= 4 ? `“${star} gila banget malam ini!”` : `“${star} bagus, tapi suasananya kurang panas.”`,
      r.ignored ? '“Ada gangguan teknis yang dibiarkan, sayang sekali.”' : '“Produksinya rapi dan lancar.”',
      r.fill > 0.85 ? '“Penuh sesak, tiketnya rebutan!”' : '“Masih banyak ruang kosong, promosinya kurang.”'
    ];
    const line = (label, value) => `<li><span>${label}</span><b>${value}</b></li>`;
    const root = open(`
      <div class="show-kicker">LAPORAN KONSER</div>
      <h2>${esc(r.name)}</h2>
      <p class="show-sub">${esc(r.venue)} • Hari ke-${r.day}</p>
      <div class="show-stars">${'★'.repeat(r.stars)}<span>${'★'.repeat(5 - r.stars)}</span></div>
      <p class="show-sub">Skor pertunjukan ${r.score} / 100</p>
      <ul class="show-list">
        ${line('Penonton', `${r.sold} (${Math.round(r.fill * 100)}%)`)}
        ${line('Pendapatan tiket (sudah masuk)', money(r.tickets))}
        ${line('Penjualan merchandise', '+' + money(r.merch))}
        ${line('Booth makanan & minuman', '+' + money(r.food))}
        ${line('Biaya penanganan insiden', '-' + money(r.spent))}
      </ul>
      ${unlocked.map((a) => `<div class="show-award">🏆 ${a.name} <b>+${money(a.reward)}</b></div>`).join('')}
      <div class="show-quotes">${comments.map((q) => `<p>${esc(q)}</p>`).join('')}</div>
      <div class="show-buttons"><button data-act="done" class="primary">Kembali ke Kantor</button><button data-act="history">Riwayat</button></div>`);
    on(root, 'done', resumeTime);
    on(root, 'history', showHistory);
  }

  function showHistory() {
    const list = app.state.concertHistory || [];
    const owned = app.state.achievements || [];
    const root = open(`
      <div class="show-kicker">PORTOFOLIO AGENSI</div>
      <h2>Riwayat Konser</h2>
      <ul class="show-list">${list.length ? list.map((h) => `<li><span>${esc(h.name)}<small>${esc(h.venue)} • ${Number(h.sold)} penonton</small></span><b>${'★'.repeat(clamp(Number(h.stars) || 1, 1, 5))}</b></li>`).join('') : '<li><span>Belum ada konser.</span></li>'}</ul>
      <div class="show-badges">${ACHIEVEMENTS.map((a) => `<span class="${owned.includes(a.id) ? 'on' : ''}">🏆 ${a.name}</span>`).join('')}</div>
      <div class="show-buttons"><button data-act="done" class="primary">Tutup</button></div>`);
    on(root, 'done', resumeTime);
  }

  const historyButton = el('<button type="button" class="history-fab" hidden>🏆 Riwayat</button>');
  document.body.appendChild(historyButton);
  historyButton.addEventListener('click', () => {
    if (app.mgmt.timeScale !== 0) resumeScale = app.mgmt.timeScale;
    setSpeed(0);
    showHistory();
  });

  // Sambungan ke aplikasi utama
  app.startLiveConcert = briefing;

  app.updateHUD = function (...args) {
    original.updateHUD.apply(this, args);
    refreshFab();
    historyButton.hidden = !this.agency;
    const top = document.getElementById('btn-launch-concert');
    if (top && isDue()) {
      top.disabled = false;
      top.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  };

  app._onInGameDayAdvanced = function (day) {
    original.dayAdvanced.call(this, day);
    refreshFab();
    if (isDue() && !this.isLive) briefing();
  };

  app.advanceDay = function () {
    if (this.isLive || overlay) return;
    if (isDue()) {
      briefing();
      return;
    }
    original.advanceDay.call(this);
  };

  app.bootAgencySession = async function (slug) {
    close();
    await original.boot.call(this, slug);
    refreshFab();
    historyButton.hidden = false;
    if (isDue()) briefing();
  };

  // Panel kanan selalu mulai tepat di bawah bar atas agar tombol tidak tertutup
  const hud = document.getElementById('game-hud');
  const dock = document.getElementById('management-dock');
  const place = () => {
    dock.style.top = window.innerWidth >= 768 && hud.offsetHeight ? `${hud.offsetTop + hud.offsetHeight + 8}px` : '';
  };
  new ResizeObserver(place).observe(hud);
  window.addEventListener('resize', place);
}
