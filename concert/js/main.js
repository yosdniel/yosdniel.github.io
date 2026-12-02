import { SceneManager } from './engine3d/sceneManager.js';
import { VenueBuilder } from './engine3d/venueBuilder.js';
import { CharacterBuilder } from './engine3d/characterBuilder.js';
import { SupabaseService } from './supabaseService.js';

function StageCraftApp() {
  this.master = null;
  this.db = null;
  this.agency = null;
  this.state = null;
  this.activeTab = 'proposals';
  this.liveTimer = null;

  this.sceneManager = new SceneManager('canvas-container');
  this.venueBuilder = new VenueBuilder(this.sceneManager.scene);
  this.charBuilder = new CharacterBuilder(this.sceneManager.scene);

  var self = this;
  this.sceneManager.registerUpdatable(function (elapsed, dt) {
    self.venueBuilder.update(elapsed, dt);
    self.charBuilder.update(elapsed, dt);
  });

  this.charBuilder.spawnLineup([{ name: 'Crew', outfit_color_hex: '#38bdf8' }], { stageY: 1.7, stageZ: -10, stageW: 16 });
  this.charBuilder.spawnCrowd(120, { arenaW: 26, arenaD: 34, stageZ: -10, stageD: 8 });
}

StageCraftApp.prototype.formatIDR = function (num) {
  var val = Math.round(Number(num) || 0);
  return 'Rp ' + val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

StageCraftApp.prototype.showToast = function (msg, type) {
  var container = document.getElementById('toast-container');
  if (!container) return;

  var colors = {
    success: 'border-emerald-400/50 bg-emerald-950/90 text-emerald-200',
    error: 'border-rose-400/50 bg-rose-950/90 text-rose-200',
    warning: 'border-amber-400/50 bg-amber-950/90 text-amber-200',
    info: 'border-sky-400/50 bg-sky-950/90 text-sky-200'
  };

  var el = document.createElement('div');
  el.className = 'px-4 py-2.5 rounded-xl border backdrop-blur-md text-xs font-semibold shadow-xl transition-all ' + (colors[type] || colors.info);
  el.textContent = msg;
  container.appendChild(el);

  setTimeout(function () {
    el.style.opacity = '0';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 300);
  }, 3600);
};

StageCraftApp.prototype.getDefaultState = function (agencyRow) {
  return {
    day: 1,
    cash: Number(agencyRow.cash || 25000000),
    totalNetWorth: Number(agencyRow.total_net_worth || 25000000),
    reputation: Number(agencyRow.reputation || 1.0),
    completedConcerts: Number(agencyRow.completed_concerts || 0),
    totalTicketsSold: Number(agencyRow.total_tickets_sold || 0),
    portalLevel: 0, // 0 = Vendor (potongan 20%), 1 = Basic Web (10%), 2 = Pro Web (5%), 3 = Enterprise (0%)
    claimedMissions: [],
    activeLoan: null,
    activeProposal: null,
    concert: {
      venueId: 'v_loteng_senja',
      stageId: 'stg_basic',
      soundId: 'snd_basic',
      lightingId: 'lgt_basic',
      lineupIds: [],
      sponsorIds: [],
      hype: 15,
      ticketPrice: 120000,
      ticketsSold: 0,
      daysRemaining: 0
    }
  };
};

StageCraftApp.prototype.init = async function () {
  var cfg = window.STAGECRAFT_CONFIG || {};
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
    this.showToast('Konfigurasi Supabase belum diisi di index.html!', 'error');
    return;
  }

  this.db = new SupabaseService(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  try {
    this.master = await this.db.loadAllMasterData();
  } catch (err) {
    this.showToast(err.message, 'error');
    return;
  }

  this._bindNavigationAndCamera();

  var savedSlug = localStorage.getItem('stagecraft_active_slug');
  if (savedSlug) {
    await this.bootAgencySession(savedSlug);
  }
};

StageCraftApp.prototype.bootAgencySession = async function (identifier) {
  try {
    var row = await this.db.getAgencyByIdentifier(identifier);
    if (!row) {
      localStorage.removeItem('stagecraft_active_slug');
      return;
    }

    this.agency = row;
    localStorage.setItem('stagecraft_active_slug', row.agency_slug);

    var saved = row.save_payload && Object.keys(row.save_payload).length > 0
      ? row.save_payload
      : this.getDefaultState(row);

    saved.cash = Number(row.cash);
    saved.reputation = Number(row.reputation);
    saved.completedConcerts = Number(row.completed_concerts);
    saved.totalTicketsSold = Number(row.total_tickets_sold);
    this.state = saved;

    var onboarding = document.getElementById('onboarding-modal');
    if (onboarding) onboarding.classList.add('hidden');

    var hud = document.getElementById('game-hud');
    if (hud) hud.classList.remove('hidden');

    var self = this;
    this.db.subscribeAgencyRealtime(row.agency_slug, function (updatedRow) {
      var diff = Number(updatedRow.cash) - self.state.cash;
      self.state.cash = Number(updatedRow.cash);
      self.updateHUD();
      if (diff > 0) {
        self.showToast('💰 Dana masuk ke kas agensi: +' + self.formatIDR(diff), 'success');
      }
    });

    this.rebuild3DScene();
    this.updateHUD();
    this.switchTab(this.activeTab);
    this.showToast('Selamat datang kembali, ' + row.agency_name + '!', 'success');
  } catch (e) {
    this.showToast('Gagal memuat sesi agensi: ' + e.message, 'error');
  }
};

StageCraftApp.prototype._bindNavigationAndCamera = function () {
  var self = this;

  var camBtns = document.querySelectorAll('[data-cam]');
  for (var i = 0; i < camBtns.length; i++) {
    camBtns[i].addEventListener('click', function () {
      var preset = this.getAttribute('data-cam');
      self.sceneManager.setCameraPreset(preset);
    });
  }

  var tabBtns = document.querySelectorAll('[data-tab]');
  for (var j = 0; j < tabBtns.length; j++) {
    tabBtns[j].addEventListener('click', function () {
      var tab = this.getAttribute('data-tab');
      self.switchTab(tab);
    });
  }

  var nextDayBtn = document.getElementById('btn-next-day');
  if (nextDayBtn) {
    nextDayBtn.addEventListener('click', function () {
      self.advanceDay();
    });
  }

  var launchBtn = document.getElementById('btn-launch-concert');
  if (launchBtn) {
    launchBtn.addEventListener('click', function () {
      self.startLiveConcert();
    });
  }

  var switchAccBtn = document.getElementById('btn-switch-account');
  if (switchAccBtn) {
    switchAccBtn.addEventListener('click', function () {
      localStorage.removeItem('stagecraft_active_slug');
      location.reload();
    });
  }
};

StageCraftApp.prototype.getSelectedVenue = function () {
  var id = this.state.concert.venueId;
  return this.master.venues.find(function (v) { return v.id === id; }) || this.master.venues[0];
};

StageCraftApp.prototype.getSelectedEquipment = function (category, id) {
  return this.master.equipment.find(function (e) { return e.category === category && e.id === id; })
    || this.master.equipment.find(function (e) { return e.category === category; });
};

StageCraftApp.prototype.getLineupArtists = function () {
  var ids = this.state.concert.lineupIds || [];
  return this.master.artists.filter(function (a) { return ids.indexOf(a.id) !== -1; });
};

StageCraftApp.prototype.getSponsorMultiplier = function () {
  var lineup = this.getLineupArtists();
  var maxMult = 1.0;
  for (var i = 0; i < lineup.length; i++) {
    var m = Number(lineup[i].sponsor_multiplier || 1.0);
    if (m > maxMult) maxMult = m;
  }
  return maxMult;
};

StageCraftApp.prototype.hasMythicArtist = function () {
  var lineup = this.getLineupArtists();
  return lineup.some(function (a) { return a.rarity_tier === 'MYTHIC_ELUSIVE'; });
};

StageCraftApp.prototype.rebuild3DScene = function () {
  if (!this.state || !this.master) return;
  var venue = this.getSelectedVenue();
  var stg = this.getSelectedEquipment('stage', this.state.concert.stageId);
  var snd = this.getSelectedEquipment('sound', this.state.concert.soundId);
  var lgt = this.getSelectedEquipment('lighting', this.state.concert.lightingId);
  var lineup = this.getLineupArtists();

  var bounds = this.venueBuilder.buildArena({
    venue: venue,
    stageTier: stg ? stg.tier : 1,
    soundTier: snd ? snd.tier : 1,
    lightingTier: lgt ? lgt.tier : 1,
    lightColorHex: lgt ? lgt.light_color_hex : '#38bdf8'
  });

  this.charBuilder.spawnLineup(lineup, bounds);
  this.charBuilder.spawnCrowd(Math.max(40, this.state.concert.ticketsSold), bounds);
};

StageCraftApp.prototype.updateHUD = function () {
  if (!this.state || !this.agency) return;

  var setTxt = function (id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setTxt('hud-agency-name', this.agency.agency_name);
  setTxt('hud-uid-badge', 'UID: ' + this.agency.uid_code);
  setTxt('hud-cash', this.formatIDR(this.state.cash));
  setTxt('hud-reputation', '★ ' + this.state.reputation.toFixed(2));
  setTxt('hud-day', 'Hari ke-' + this.state.day);
  setTxt('hud-hype', Math.round(this.state.concert.hype) + '%');

  var venue = this.getSelectedVenue();
  var cap = venue ? venue.capacity : 220;
  setTxt('hud-tickets', this.state.concert.ticketsSold + ' / ' + cap);

  var launchBtn = document.getElementById('btn-launch-concert');
  if (launchBtn) {
    var ready = this.state.concert.lineupIds.length > 0;
    launchBtn.disabled = !ready;
    launchBtn.classList.toggle('opacity-50', !ready);
  }
};

StageCraftApp.prototype.syncAndRefresh = function () {
  this.updateHUD();
  this.switchTab(this.activeTab);
  if (this.db && this.agency) {
    this.db.saveAgencyProgress(this.agency.agency_slug, this.state);
  }
};

StageCraftApp.prototype.switchTab = function (tabName) {
  this.activeTab = tabName;

  var tabBtns = document.querySelectorAll('[data-tab]');
  for (var i = 0; i < tabBtns.length; i++) {
    var isCurrent = tabBtns[i].getAttribute('data-tab') === tabName;
    tabBtns[i].classList.toggle('bg-sky-500/20', isCurrent);
    tabBtns[i].classList.toggle('text-sky-300', isCurrent);
    tabBtns[i].classList.toggle('border-sky-400/50', isCurrent);
  }

  var panel = document.getElementById('tab-content-panel');
  if (!panel || !this.state || !this.master) return;

  if (tabName === 'proposals') panel.innerHTML = this.renderProposalsAndMissionsTab();
  else if (tabName === 'venue') panel.innerHTML = this.renderVenueAndGearTab();
  else if (tabName === 'artists') panel.innerHTML = this.renderArtistsTab();
  else if (tabName === 'sponsors') panel.innerHTML = this.renderSponsorsAndBankTab();
  else if (tabName === 'tickets') panel.innerHTML = this.renderTicketsAndWebTab();
  else if (tabName === 'topup') {
    panel.innerHTML = this.renderTopupAndLeaderboardTab();
    this.loadLeaderboardAsync();
  }

  this._bindDynamicTabActions(panel);
};

// =========================================================================
// TAB 1: TENDER KLIEN & MISI KARIER
// =========================================================================
StageCraftApp.prototype.renderProposalsAndMissionsTab = function () {
  var self = this;
  var activeProp = this.state.activeProposal;

  var propHtml = '<div class="mb-4"><h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider mb-2">📋 Tender & Kontrak Klien</h3>';
  if (activeProp) {
    propHtml += '<div class="p-3.5 rounded-xl bg-sky-950/60 border border-sky-400/40 mb-3">' +
      '<div class="flex justify-between items-center">' +
      '<span class="text-xs font-bold text-sky-300">TENDER AKTIF: ' + activeProp.event_name + '</span>' +
      '<span class="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">Sisa ' + this.state.concert.daysRemaining + ' Hari</span>' +
      '</div>' +
      '<p class="text-xs text-slate-300 mt-1">Klien: ' + activeProp.client_name + ' | Pelunasan Akhir: <strong class="text-emerald-300">' + this.formatIDR(activeProp.budget_payout - activeProp.down_payment) + '</strong></p>' +
      '<p class="text-[11px] text-slate-400 mt-1">Syarat: Min. ' + activeProp.req_min_tickets + ' tiket terjual, Hype ' + activeProp.req_min_hype + '%, Genre: ' + (activeProp.req_genre || 'Bebas') + '</p>' +
      '</div>';
  } else {
    propHtml += '<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">';
    this.master.proposals.forEach(function (p) {
      var locked = self.state.reputation < Number(p.min_reputation);
      propHtml += '<div class="p-3 rounded-xl bg-slate-900/80 border border-slate-700/70 flex flex-col justify-between">' +
        '<div>' +
        '<div class="flex justify-between items-start gap-2">' +
        '<h4 class="text-xs font-bold text-white">' + p.event_name + '</h4>' +
        '<span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-amber-300">★ ' + p.min_reputation + '</span>' +
        '</div>' +
        '<p class="text-[11px] text-slate-400 mt-0.5">' + p.client_name + ' • Genre: <span class="text-sky-300">' + p.req_genre + '</span></p>' +
        '<div class="mt-2 text-[11px] text-slate-300 space-y-0.5">' +
        '<div>Total Nilai Kontrak: <strong class="text-emerald-400">' + self.formatIDR(p.budget_payout) + '</strong> (DP: ' + self.formatIDR(p.down_payment) + ')</div>' +
        '<div>Target: ' + p.req_min_tickets + ' Tiket • Hype ' + p.req_min_hype + '% • Waktu: ' + p.days_to_prepare + ' Hari</div>' +
        '</div></div>' +
        '<button data-accept-proposal="' + p.id + '" ' + (locked ? 'disabled' : '') + ' class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold ' + (locked ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
        (locked ? 'Butuh Reputasi ★ ' + p.min_reputation : 'Ambil Tender (+DP ' + self.formatIDR(p.down_payment) + ')') +
        '</button></div>';
    });
    propHtml += '</div>';
  }
  propHtml += '</div>';

  var missionHtml = '<div><h3 class="text-sm font-bold text-amber-300 uppercase tracking-wider mb-2">🏆 Misi Karier Promotor</h3><div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">';
  this.master.missions.forEach(function (m) {
    var claimed = self.state.claimedMissions.indexOf(m.id) !== -1;
    var currentVal = 0;
    if (m.requirement_type === 'COMPLETED_CONCERTS') currentVal = self.state.completedConcerts;
    else if (m.requirement_type === 'TOTAL_TICKETS') currentVal = self.state.totalTicketsSold;
    else if (m.requirement_type === 'PORTAL_LEVEL') currentVal = self.state.portalLevel;
    else if (m.requirement_type === 'REPUTATION_REACHED') currentVal = self.state.reputation;

    var done = currentVal >= Number(m.target_value);
    missionHtml += '<div class="p-3 rounded-xl bg-slate-900/80 border ' + (claimed ? 'border-emerald-500/30 opacity-60' : done ? 'border-amber-400/60' : 'border-slate-800') + '">' +
      '<h4 class="text-xs font-bold text-white">' + m.title + '</h4>' +
      '<p class="text-[11px] text-slate-400 mt-0.5">' + m.description + '</p>' +
      '<p class="text-[11px] text-emerald-300 mt-1.5 font-semibold">Hadiah: ' + self.formatIDR(m.reward_cash) + ' & +' + m.reward_reputation + ' ★</p>' +
      '<button data-claim-mission="' + m.id + '" ' + (!done || claimed ? 'disabled' : '') + ' class="mt-2 w-full py-1.5 rounded-lg text-xs font-bold ' +
      (claimed ? 'bg-emerald-900/40 text-emerald-300' : done ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500') + '">' +
      (claimed ? '✓ Sudah Diklaim' : done ? 'Klaim Hadiah Sekarang' : 'Progres: ' + currentVal + ' / ' + m.target_value) +
      '</button></div>';
  });
  missionHtml += '</div></div>';

  return propHtml + missionHtml;
};

// =========================================================================
// TAB 2: VENUE & PRODUCTION GEAR (3D STAGE, SOUND, LIGHTING)
// =========================================================================
StageCraftApp.prototype.renderVenueAndGearTab = function () {
  var self = this;
  var html = '<h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider mb-2">🏟️ Pilih Venue Konser (Mengubah Arena 3D)</h3>' +
    '<div class="grid grid-cols-1 md:grid
