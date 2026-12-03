import { SceneManager } from './engine3d/sceneManager.js?v=12';
import { VenueBuilder } from './engine3d/venueBuilder.js?v=15';
import { CharacterBuilder } from './engine3d/characterBuilder.js?v=12';
import { ProductionBuilder } from './engine3d/productionBuilder.js?v=15';
import { SupabaseService } from './supabaseService.js?v=10';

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

  this.production = new ProductionBuilder(this.sceneManager.scene);

  var self = this;
  this.sceneManager.registerUpdatable(function (elapsed, dt) {
    self.venueBuilder.update(elapsed, dt);
    self.production.update(elapsed);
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

StageCraftApp.prototype.getUserRole = function () {
  return (this.agency && this.agency.role) ? String(this.agency.role).toLowerCase() : 'player';
};

StageCraftApp.prototype.isStaffAccount = function () {
  var role = this.getUserRole();
  return role === 'admin' || role === 'developer';
};

StageCraftApp.prototype.getDefaultState = function (agencyRow) {
  return {
    day: 1,
    role: (agencyRow.role || 'player').toLowerCase(),
    cash: Number(agencyRow.cash || 25000000),
    totalNetWorth: Number(agencyRow.total_net_worth || 25000000),
    reputation: Number(agencyRow.reputation || 1.0),
    completedConcerts: Number(agencyRow.completed_concerts || 0),
    totalTicketsSold: Number(agencyRow.total_tickets_sold || 0),
    portalLevel: 0,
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
    this.showToast('Konfigurasi Supabase belum dimuat!', 'error');
    return;
  }

  this.db = new SupabaseService(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  try {
    this.master = await this.db.loadAllMasterData();
  } catch (err) {
    this.showToast(err.message, 'error');
    throw err;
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

    var saved = row.save_payload && Object.keys(row.save_payload).length > 0 && row.save_payload.concert
      ? row.save_payload
      : this.getDefaultState(row);

    saved.role = (row.role || 'player').toLowerCase();
    saved.cash = Number(row.cash);
    saved.totalNetWorth = Math.max(Number(row.total_net_worth || 0), Number(row.cash));
    saved.reputation = Number(row.reputation);
    saved.completedConcerts = Number(row.completed_concerts || 0);
    saved.totalTicketsSold = Number(row.total_tickets_sold || 0);
    this.state = saved;

    var onboarding = document.getElementById('onboarding-modal');
    if (onboarding) onboarding.classList.add('hidden');

    var hud = document.getElementById('game-hud');
    if (hud) hud.classList.remove('hidden');

    var founderEl = document.getElementById('hud-founder-name');
    if (founderEl && row.founder_name) founderEl.textContent = 'CEO: ' + row.founder_name;

    if (this.isStaffAccount()) {
      this._initAdminConsole();
    }

    var self = this;
    this.db.subscribeAgencyRealtime(row.agency_slug, function (updatedRow) {
      var diff = Number(updatedRow.cash) - self.state.cash;
      self.state.cash = Number(updatedRow.cash);
      if (updatedRow.role) {
        self.agency.role = updatedRow.role;
        self.state.role = String(updatedRow.role).toLowerCase();
        if (self.isStaffAccount()) self._initAdminConsole();
      }
      self.updateHUD();
      if (diff > 0) {
        self.showToast('💰 Dana masuk ke kas agensi: +' + self.formatIDR(diff), 'success');
      }
    });

    this.rebuild3DScene();
    this.updateHUD();
    this.switchTab(this.activeTab);
    this.showToast('Selamat datang, ' + row.agency_name + (this.isStaffAccount() ? ' [' + saved.role.toUpperCase() + ']' : '') + '!', 'success');
  } catch (e) {
    this.showToast('Gagal memuat sesi agensi: ' + e.message, 'error');
    throw e;
  }
};

/* ============================================================================
   DEVELOPER & ADMIN CONSOLE (Hak Akses Bertingkat: 'admin' vs 'developer')
   ============================================================================ */
StageCraftApp.prototype._initAdminConsole = function () {
  if (this._adminInitialized) return;
  this._adminInitialized = true;

  var self = this;
  var role = this.getUserRole();
  var isDev = role === 'developer';
  var roleLabel = role.toUpperCase();

  var uidBadge = document.getElementById('hud-uid-badge');
  if (uidBadge && uidBadge.parentNode && !document.getElementById('btn-open-admin')) {
    var devBtn = document.createElement('button');
    devBtn.id = 'btn-open-admin';
    devBtn.type = 'button';
    devBtn.className = isDev
      ? 'ml-1.5 px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 border border-rose-400/50 text-[10px] font-extrabold tracking-wider uppercase transition cursor-pointer'
      : 'ml-1.5 px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-400/50 text-[10px] font-extrabold tracking-wider uppercase transition cursor-pointer';
    devBtn.textContent = '⚡ ' + roleLabel;
    uidBadge.parentNode.appendChild(devBtn);
  }

  var cashButtonsHtml = isDev
    ? '<div class="grid grid-cols-3 gap-2">' +
        '<button type="button" data-adm-cash="50000000" class="py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold">+50 Juta</button>' +
        '<button type="button" data-adm-cash="500000000" class="py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold">+500 Juta</button>' +
        '<button type="button" data-adm-cash="5000000000" class="py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold">+5 Miliar</button>' +
      '</div>'
    : '<div class="grid grid-cols-1 gap-2">' +
        '<button type="button" data-adm-cash="50000000" class="py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold">+50 Juta (Bantuan Kas Admin)</button>' +
      '</div>';

  var devOnlySectionHtml = isDev
    ? '<div class="p-3 rounded-xl bg-slate-950/70 border border-slate-800">' +
        '<div class="font-bold text-sky-300 mb-2">⭐ Reputasi & Simulasi Konser (Developer)</div>' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<button type="button" id="adm-btn-rep" class="py-1.5 px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold">Reputasi 5.00 ★</button>' +
          '<button type="button" id="adm-btn-soldout" class="py-1.5 px-2 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 font-bold">Hype 100% & Sold Out</button>' +
        '</div>' +
      '</div>'
    : '';

  var engineAndLoanHtml = isDev
    ? '<div class="grid grid-cols-2 gap-2">' +
        '<button type="button" id="adm-btn-pyro" class="py-1.5 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold">Tes Pyro Panggung</button>' +
        '<button type="button" id="adm-btn-clearloan" class="py-1.5 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold">Hapus Hutang Bank</button>' +
      '</div>'
    : '<div class="grid grid-cols-1 gap-2">' +
        '<button type="button" id="adm-btn-pyro" class="py-1.5 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold">Tes Pyro Panggung</button>' +
      '</div>';

  var modal = document.createElement('div');
  modal.id = 'admin-dev-modal';
  modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/80 backdrop-blur-md p-4';
  modal.innerHTML =
    '<div class="w-full max-w-md rounded-2xl bg-slate-900/95 border border-amber-500/40 p-5 text-slate-100 shadow-2xl">' +
      '<div class="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">' +
        '<div>' +
          '<h3 class="text-sm font-extrabold text-amber-300 tracking-wide">⚡ STAGECRAFT ' + roleLabel + ' PANEL</h3>' +
          '<p class="text-[11px] text-slate-400">Agensi: <strong class="text-white">' + this.agency.agency_name + '</strong> (' + this.agency.uid_code + ')</p>' +
        '</div>' +
        '<button id="btn-close-admin" type="button" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300">✕</button>' +
      '</div>' +

      '<div class="space-y-3 text-xs">' +
        '<div class="p-3 rounded-xl bg-slate-950/70 border border-slate-800">' +
          '<div class="font-bold text-emerald-300 mb-2">💰 Suntik Dana Kas</div>' +
          cashButtonsHtml +
        '</div>' +
        devOnlySectionHtml +
        '<div class="p-3 rounded-xl bg-slate-950/70 border border-slate-800">' +
          '<div class="font-bold text-rose-300 mb-2">🎆 Kontrol Panggung & Operasional</div>' +
          engineAndLoanHtml +
        '</div>' +
      '</div>' +
    '</div>';

  document.body.appendChild(modal);

  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target) return;
    var currentRole = self.getUserRole();

    if (target.id === 'btn-open-admin') {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    } else if (target.id === 'btn-close-admin' || target === modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    } else if (target.hasAttribute('data-adm-cash')) {
      var addVal = Number(target.getAttribute('data-adm-cash') || 0);
      if (currentRole === 'admin' && addVal > 50000000) return;
      self.state.cash += addVal;
      self.showToast('⚡ [' + currentRole.toUpperCase() + '] Kas ditambah +' + self.formatIDR(addVal), 'success');
      self.syncAndRefresh();
    } else if (target.id === 'adm-btn-pyro') {
      self.venueBuilder.triggerPyro();
      self.showToast('🎆 Efek Pyro panggung dipicu!', 'info');
    } else if (currentRole === 'developer') {
      if (target.id === 'adm-btn-rep') {
        self.state.reputation = 5.0;
        self.showToast('⚡ [DEV] Reputasi agensi diatur ke 5.00 ★', 'success');
        self.syncAndRefresh();
      } else if (target.id === 'adm-btn-soldout') {
        var venue = self.getSelectedVenue();
        self.state.concert.hype = 100;
        self.state.concert.ticketsSold = venue ? Number(venue.capacity) : 500;
        self.rebuild3DScene();
        self.showToast('⚡ [DEV] Hype 100% & Tiket Sold Out (' + self.state.concert.ticketsSold + ' penonton)!', 'success');
        self.syncAndRefresh();
      } else if (target.id === 'adm-btn-clearloan') {
        self.state.activeLoan = null;
        self.showToast('⚡ [DEV] Pinjaman aktif dibersihkan.', 'success');
        self.syncAndRefresh();
      }
    }
  });
};

StageCraftApp.prototype._bindNavigationAndCamera = function () {
  if (this._boundNav) return;
  this._boundNav = true;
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

  // Kamera hanya diatur ulang saat venue berganti
  if (this._shownVenueId !== venue.id) {
    this._shownVenueId = venue.id;
    this.sceneManager.fitToVenue(bounds);
  }

  this.production.build({
    bounds: bounds,
    venue: venue,
    lineup: lineup,
    stageTier: stg ? stg.tier : 1,
    soundTier: snd ? snd.tier : 1,
    lightingTier: lgt ? lgt.tier : 1,
    lightColorHex: lgt ? lgt.light_color_hex : '#38bdf8'
  });

  this.charBuilder.spawnLineup(lineup, bounds);
  this.charBuilder.spawnCrowd(Math.max(40, this.state.concert.ticketsSold), bounds);
  this.sceneManager.refreshShadows();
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

  var badgeEl = document.getElementById('active-project-badge');
  if (badgeEl) {
    badgeEl.textContent = this.state.activeProposal
      ? 'Tender: ' + this.state.activeProposal.event_name
      : 'Konser Mandiri • ' + (venue ? venue.name : 'Arena');
  }

  var launchBtn = document.getElementById('btn-launch-concert');
  if (launchBtn) {
    var ready = this.state.concert.lineupIds.length > 0;
    launchBtn.disabled = !ready;
    launchBtn.classList.toggle('opacity-50', !ready);
  }
};

StageCraftApp.prototype.syncAndRefresh = function () {
  if (this.state) {
    this.state.totalNetWorth = Math.max(Number(this.state.totalNetWorth || 0), Number(this.state.cash || 0));
  }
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
    propHtml += '<div class="grid grid-cols-1 gap-2.5">';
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

  var missionHtml = '<div><h3 class="text-sm font-bold text-amber-300 uppercase tracking-wider mb-2">🏆 Misi Karier Promotor</h3><div class="grid grid-cols-1 gap-2.5">';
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

StageCraftApp.prototype.renderVenueAndGearTab = function () {
  var self = this;
  var html = '<h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider mb-2">🏟️ Pilih Venue Konser (Mengubah Arena 3D)</h3>' +
    '<div class="grid grid-cols-1 gap-2.5 mb-4">';

  this.master.venues.forEach(function (v) {
    var selected = self.state.concert.venueId === v.id;
    var locked = self.state.reputation < Number(v.min_reputation);
    html += '<div class="p-3 rounded-xl border ' + (selected ? 'bg-sky-950/60 border-sky-400' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start">' +
      '<div><h4 class="text-xs font-bold text-white">' + v.name + ' <span class="text-[10px] text-sky-400">(' + v.city + ')</span></h4>' +
      '<p class="text-[11px] text-slate-400 mt-0.5">' + v.description + '</p></div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300">★ ' + v.min_reputation + '</span>' +
      '</div>' +
      '<div class="flex justify-between items-center mt-2.5 text-[11px]">' +
      '<span class="text-slate-300">Kapasitas: <strong>' + v.capacity.toLocaleString('id-ID') + '</strong> • Sewa: <strong class="text-amber-300">' + self.formatIDR(v.rental_cost) + '</strong></span>' +
      '<button data-select-venue="' + v.id + '" ' + (selected || locked ? 'disabled' : '') + ' class="px-3 py-1 rounded-lg font-bold ' +
      (selected ? 'bg-emerald-600/30 text-emerald-300' : locked ? 'bg-slate-800 text-slate-500' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
      (selected ? 'Dipilih' : locked ? 'Terkunci' : 'Sewa Venue') +
      '</button></div></div>';
  });
  html += '</div>';

  var cats = [
    { key: 'stage', label: '🏗️ Konstruksi Panggung 3D', stateKey: 'stageId' },
    { key: 'sound', label: '🔊 Sistem Tata Suara (Line Array)', stateKey: 'soundId' },
    { key: 'lighting', label: '✨ Tata Cahaya & Piroteknik', stateKey: 'lightingId' }
  ];

  cats.forEach(function (c) {
    html += '<h3 class="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-2 mt-3">' + c.label + '</h3><div class="grid grid-cols-1 gap-2">';
    self.master.equipment.filter(function (e) { return e.category === c.key; }).forEach(function (eq) {
      var isEq = self.state.concert[c.stateKey] === eq.id;
      html += '<div class="p-2.5 rounded-xl border ' + (isEq ? 'bg-indigo-950/60 border-indigo-400' : 'bg-slate-900/80 border-slate-800') + ' flex justify-between items-center gap-2">' +
        '<div><div class="text-xs font-bold text-white">' + eq.name + '</div>' +
        '<div class="text-[10px] text-slate-400">Visual +' + eq.visual_score + ' • Audio +' + eq.audio_score + ' • Biaya: <span class="text-amber-300">' + self.formatIDR(eq.cost) + '</span></div></div>' +
        '<button data-buy-eq="' + eq.id + '" data-eq-cat="' + c.stateKey + '" ' + (isEq ? 'disabled' : '') + ' class="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ' +
        (isEq ? 'bg-emerald-600/30 text-emerald-300' : 'bg-indigo-600 hover:bg-indigo-500 text-white') + '">' +
        (isEq ? 'Terpasang' : 'Pasang') +
        '</button></div>';
    });
    html += '</div>';
  });

  return html;
};

StageCraftApp.prototype.renderArtistsTab = function () {
  var self = this;
  var lineup = this.getLineupArtists();

  var html = '<div class="flex flex-wrap justify-between items-center gap-2 mb-3">' +
    '<div><h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider">🎤 Line-Up Artis Konser (' + lineup.length + ' / 5 Slot)</h3>' +
    '<p class="text-[11px] text-slate-400">Artis <span class="text-amber-300 font-bold">MYTHIC ELUSIVE</span> sulit di-booking, namun melipatgandakan kontrak sponsor & membuka Sponsor Sultan!</p></div>' +
    '<div class="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-300 font-bold">Pengali Sponsor Aktif: ' + this.getSponsorMultiplier().toFixed(2) + 'x</div>' +
    '</div><div class="grid grid-cols-1 gap-2.5">';

  this.master.artists.forEach(function (a) {
    var booked = self.state.concert.lineupIds.indexOf(a.id) !== -1;
    var locked = self.state.reputation < Number(a.min_reputation);
    var isMythic = a.rarity_tier === 'MYTHIC_ELUSIVE';
    var chancePct = Math.round(Number(a.booking_chance || 1) * 100);

    var badgeStyle = isMythic
      ? 'bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-200 border border-amber-400/50'
      : a.origin === 'INTERNATIONAL'
      ? 'bg-purple-500/20 text-purple-300'
      : 'bg-sky-500/20 text-sky-300';

    html += '<div class="p-3 rounded-xl border ' + (booked ? 'bg-emerald-950/40 border-emerald-400/60' : isMythic ? 'bg-slate-900/95 border-amber-500/40' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start gap-2">' +
      '<div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded-full font-bold ' + badgeStyle + '">' + a.tier_label + ' • ' + a.origin + '</span>' +
      '<h4 class="text-xs font-bold text-white mt-1">' + a.name + ' <span class="text-slate-400 font-normal">(' + a.genre + ')</span></h4>' +
      '</div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0">★ ' + a.min_reputation + '</span>' +
      '</div>' +
      '<p class="text-[11px] text-slate-400 mt-1">' + a.bio + '</p>' +
      '<div class="mt-2 flex flex-wrap gap-2 text-[10px] text-slate-300">' +
      '<span>Fee: <strong class="text-amber-300">' + self.formatIDR(a.fee) + '</strong></span>' +
      '<span>• Pop: <strong>' + a.popularity + '</strong></span>' +
      (chancePct < 100 ? '<span class="text-rose-300 font-bold">• Peluang Lobi: ' + chancePct + '%</span>' : '') +
      (Number(a.sponsor_multiplier) > 1 ? '<span class="text-emerald-300 font-bold">• Sponsor ' + a.sponsor_multiplier + 'x</span>' : '') +
      '</div>' +
      '<button data-book-artist="' + a.id + '" ' + (booked || locked ? 'disabled' : '') + ' class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold ' +
      (booked ? 'bg-emerald-600/30 text-emerald-300' : locked ? 'bg-slate-800 text-slate-500' : isMythic ? 'bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-90 text-white' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
      (booked ? '✓ Masuk Line-Up Panggung' : locked ? 'Butuh Reputasi ★ ' + a.min_reputation : isMythic ? 'Ajukan Lobi Eksklusif (' + chancePct + '% Sukses)' : 'Kontrak Artis (' + self.formatIDR(a.fee) + ')') +
      '</button></div>';
  });

  html += '</div>';
  return html;
};

StageCraftApp.prototype.renderSponsorsAndBankTab = function () {
  var self = this;
  var mult = this.getSponsorMultiplier();
  var hasMythic = this.hasMythicArtist();

  var html = '<div class="mb-4"><div class="flex justify-between items-center mb-2">' +
    '<h3 class="text-sm font-bold text-emerald-300 uppercase tracking-wider">🤝 Kontrak Sponsor Konser</h3>' +
    '<span class="text-xs text-amber-300 font-bold">Bonus Pengali Artis: ' + mult.toFixed(2) + 'x</span></div>' +
    '<div class="grid grid-cols-1 gap-2.5">';

  this.master.sponsors.forEach(function (sp) {
    var signed = self.state.concert.sponsorIds.indexOf(sp.id) !== -1;
    var repLocked = self.state.reputation < Number(sp.min_reputation) || self.state.concert.hype < Number(sp.min_hype);
    var mythicLocked = sp.requires_mythic_artist && !hasMythic;
    var finalPayout = Math.round(Number(sp.payout) * mult);

    var isSovereign = sp.sponsor_tier === 'SOVEREIGN_TITLE';
    var isMain = sp.sponsor_tier === 'MAIN_SPONSOR';

    html += '<div class="p-3 rounded-xl border ' + (signed ? 'bg-emerald-950/50 border-emerald-400' : isSovereign ? 'bg-amber-950/25 border-amber-400/50' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start">' +
      '<div><span class="text-[10px] px-2 py-0.5 rounded font-bold ' + (isSovereign ? 'bg-amber-500/30 text-amber-200' : isMain ? 'bg-indigo-500/30 text-indigo-200' : 'bg-slate-800 text-slate-300') + '">' + sp.sponsor_tier + '</span>' +
      '<h4 class="text-xs font-bold text-white mt-1">' + sp.name + '</h4>' +
      '<p class="text-[11px] text-slate-400">' + sp.category + ' • Syarat: ★ ' + sp.min_reputation + ' & Hype ' + sp.min_hype + '%</p></div>' +
      '<div class="text-right"><div class="text-xs font-extrabold text-emerald-400">' + self.formatIDR(finalPayout) + '</div>' +
      (mult > 1 ? '<div class="text-[10px] text-amber-300">(Dasar ' + self.formatIDR(sp.payout) + ')</div>' : '') + '</div></div>' +
      '<button data-sign-sponsor="' + sp.id + '" ' + (signed || repLocked || mythicLocked ? 'disabled' : '') + ' class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold ' +
      (signed ? 'bg-emerald-600/30 text-emerald-300' : (repLocked || mythicLocked) ? 'bg-slate-800 text-slate-500' : isSovereign ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-emerald-600 hover:bg-emerald-500 text-white') + '">' +
      (signed ? '✓ Sponsor Aktif' : mythicLocked ? 'Wajib Kontrak Artis Mythic Elusive' : repLocked ? 'Syarat Reputasi / Hype Belum Cukup' : 'Teken Kontrak Sponsor') +
      '</button></div>';
  });
  html += '</div></div>';

  html += '<div><h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider mb-2">🏦 Pembiayaan & Kredit Bank</h3>';
  if (this.state.activeLoan) {
    var ln = this.state.activeLoan;
    html += '<div class="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/40 flex flex-wrap justify-between items-center gap-2">' +
      '<div><div class="text-xs font-bold text-rose-300">Pinjaman Aktif: ' + ln.bank_name + '</div>' +
      '<div class="text-[11px] text-slate-300">Sisa Tagihan: <strong>' + this.formatIDR(ln.remaining) + '</strong> • Cicilan Harian: ' + this.formatIDR(ln.dailyInstallment) + ' (' + ln.daysLeft + ' hari lagi)</div></div>' +
      '<button data-repay-loan="1" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">Lunasi Sekarang</button>' +
      '</div>';
  } else {
    html += '<div class="grid grid-cols-1 gap-2.5">';
    this.master.banks.forEach(function (b) {
      var locked = self.state.reputation < Number(b.min_reputation);
      html += '<div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800">' +
        '<h4 class="text-xs font-bold text-white">' + b.bank_name + '</h4>' +
        '<p class="text-[11px] text-slate-400 mt-0.5">' + b.description + '</p>' +
        '<div class="text-xs font-bold text-emerald-400 mt-1.5">Plafon: ' + self.formatIDR(b.amount) + '</div>' +
        '<div class="text-[10px] text-slate-300">Bunga: ' + Math.round(Number(b.interest_rate) * 100) + '% • Tenor: ' + b.tenor_days + ' Hari</div>' +
        '<button data-take-loan="' + b.id + '" ' + (locked ? 'disabled' : '') + ' class="mt-2 w-full py-1.5 rounded-lg text-xs font-bold ' +
        (locked ? 'bg-slate-800 text-slate-500' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
        (locked ? 'Butuh Reputasi ★ ' + b.min_reputation : 'Ajukan Pencairan') +
        '</button></div>';
    });
    html += '</div>';
  }
  html += '</div>';

  return html;
};

StageCraftApp.prototype.renderTicketsAndWebTab = function () {
  var c = this.state.concert;
  var venue = this.getSelectedVenue();
  var feeRates = [0.20, 0.10, 0.05, 0.00];
  var upgradeCosts = [12000000, 45000000, 150000000, 0];
  var lvl = this.state.portalLevel || 0;
  var currentFeePct = Math.round(feeRates[lvl] * 100);

  return '<div class="space-y-3">' +
    '<div class="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-bold text-sky-300 uppercase tracking-wider mb-2">🎟️ Pengaturan Harga & Promosi Tiket</h3>' +
    '<div class="text-xs text-slate-300 mb-2">Harga Tiket Saat Ini: <strong class="text-emerald-400 text-sm">' + this.formatIDR(c.ticketPrice) + '</strong></div>' +
    '<div class="flex gap-2 mb-3">' +
    '<button data-ticket-delta="-25000" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">- Rp 25.000</button>' +
    '<button data-ticket-delta="25000" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">+ Rp 25.000</button>' +
    '<button data-ticket-delta="100000" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">+ Rp 100.000</button>' +
    '</div>' +
    '<div class="text-xs text-slate-300 mb-2">Terjual: <strong>' + c.ticketsSold + ' / ' + venue.capacity + '</strong> tiket (Hype: <strong>' + Math.round(c.hype) + '%</strong>)</div>' +
    '<div class="grid grid-cols-2 gap-2 mt-3">' +
    '<button data-promo-type="social" class="py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white">📱 Kampanye Medsos (Rp 2 Jt)<br><span class="text-[10px] font-normal text-indigo-200">+10% Hype & Tarik Penonton</span></button>' +
    '<button data-promo-type="billboard" class="py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white">🏙️ Billboard & Media (Rp 8 Jt)<br><span class="text-[10px] font-normal text-purple-200">+24% Hype & Lonjakan Tiket</span></button>' +
    '</div></div>' +

    '<div class="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-bold text-emerald-300 uppercase tracking-wider mb-1">🌐 Website Ticketing Pribadi Agensi</h3>' +
    '<p class="text-[11px] text-slate-400">Domain Aktif: <strong class="text-sky-300">' + this.agency.portal_domain + '</strong></p>' +
    '<div class="mt-2 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs space-y-1">' +
    '<div>Level Portal Web: <strong class="text-amber-300">Level ' + lvl + ' / 3</strong></div>' +
    '<div>Potongan Komisi Vendor Tiket: <strong class="' + (currentFeePct === 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + currentFeePct + '% per tiket</strong></div>' +
    '</div>' +
    (lvl < 3
      ? '<button data-upgrade-portal="1" class="mt-3 w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white">Upgrade ke Level ' + (lvl + 1) + ' (' + this.formatIDR(upgradeCosts[lvl]) + ')</button>'
      : '<div class="mt-3 py-2 text-center rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold">✓ Infrastruktur Ticketing Mandiri Maksimal (0% Potongan)</div>') +
    '</div></div>';
};

StageCraftApp.prototype.renderTopupAndLeaderboardTab = function () {
  var packages = [
    { name: 'Paket Modal Pemula', idr: 10000, reward: 50000000 },
    { name: 'Paket Festival Nasional', idr: 25000, reward: 200000000 },
    { name: 'Paket Tur Stadion Sultan', idr: 50000, reward: 1000000000 }
  ];

  var html = '<div class="space-y-3">' +
    '<div><h3 class="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">💳 Suntikan Modal Instan (QRIS)</h3><div class="space-y-2">';

  var self = this;
  packages.forEach(function (pkg, idx) {
    html += '<div class="p-3 rounded-xl bg-slate-900/85 border border-slate-800 flex justify-between items-center">' +
      '<div><div class="text-xs font-bold text-white">' + pkg.name + '</div>' +
      '<div class="text-xs text-emerald-400 font-bold">+' + self.formatIDR(pkg.reward) + ' Kas Game</div></div>' +
      '<button data-topup-idx="' + idx + '" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">QRIS Rp ' + pkg.idr.toLocaleString('id-ID') + '</button>' +
      '</div>';
  });

  html += '<div id="qris-payment-box" class="hidden p-3 rounded-xl bg-sky-950/60 border border-sky-400/50 text-xs"></div></div>' +
    '<div><h3 class="text-xs font-bold text-sky-300 uppercase tracking-wider mb-2">🌍 Peringkat Promotor Global (Realtime)</h3>' +
    '<div id="leaderboard-list" class="p-3 rounded-xl bg-slate-900/85 border border-slate-800 text-xs text-slate-400">Memuat peringkat...</div></div></div>';

  return html;
};

StageCraftApp.prototype.loadLeaderboardAsync = async function () {
  var box = document.getElementById('leaderboard-list');
  if (!box || !this.db) return;
  try {
    var rows = await this.db.getLeaderboard();
    var self = this;
    box.innerHTML = rows.map(function (r, idx) {
      return '<div class="flex justify-between items-center py-1.5 border-b border-slate-800/80 last:border-0">' +
        '<div><span class="font-bold text-amber-300">#' + (idx + 1) + '</span> <strong class="text-white">' + r.agency_name + '</strong> <span class="text-[10px] text-slate-400">(' + r.uid_code + ')</span></div>' +
        '<div class="text-right"><span class="text-amber-300 font-bold">★ ' + Number(r.reputation).toFixed(2) + '</span> • <span class="text-emerald-400">' + self.formatIDR(r.cash) + '</span></div>' +
        '</div>';
    }).join('');
  } catch (e) {
    box.textContent = 'Gagal memuat leaderboard.';
  }
};

StageCraftApp.prototype._bindDynamicTabActions = function (panel) {
  var self = this;

  panel.querySelectorAll('[data-accept-proposal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-accept-proposal');
      var prop = self.master.proposals.find(function (p) { return p.id === id; });
      if (!prop) return;
      self.state.activeProposal = prop;
      self.state.cash += Number(prop.down_payment);
      self.state.concert.daysRemaining = Number(prop.days_to_prepare);
      self.showToast('Tender diterima! Uang muka DP +' + self.formatIDR(prop.down_payment) + ' masuk ke kas.', 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-claim-mission]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-claim-mission');
      var m = self.master.missions.find(function (item) { return item.id === id; });
      if (!m || self.state.claimedMissions.indexOf(id) !== -1) return;
      self.state.claimedMissions.push(id);
      self.state.cash += Number(m.reward_cash);
      self.state.reputation = Math.min(5.0, self.state.reputation + Number(m.reward_reputation));
      self.showToast('Misi selesai! Hadiah +' + self.formatIDR(m.reward_cash) + ' & +' + m.reward_reputation + ' ★', 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-select-venue]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-select-venue');
      var v = self.master.venues.find(function (item) { return item.id === id; });
      if (!v) return;
      if (self.state.cash < Number(v.rental_cost)) {
        self.showToast('Kas tidak cukup untuk menyewa ' + v.name, 'error');
        return;
      }
      self.state.cash -= Number(v.rental_cost);
      self.state.concert.venueId = v.id;
      self.rebuild3DScene();
      self.showToast('Venue dipindahkan ke ' + v.name + '!', 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-buy-eq]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-buy-eq');
      var stateKey = this.getAttribute('data-eq-cat');
      var eq = self.master.equipment.find(function (item) { return item.id === id; });
      if (!eq) return;
      if (self.state.cash < Number(eq.cost)) {
        self.showToast('Kas tidak cukup untuk memasang ' + eq.name, 'error');
        return;
      }
      self.state.cash -= Number(eq.cost);
      self.state.concert[stateKey] = eq.id;
      self.state.concert.hype = Math.min(100, self.state.concert.hype + Math.round(Number(eq.hype_bonus || 0) * 100));
      self.rebuild3DScene();
      self.showToast('Terpasang di panggung 3D: ' + eq.name, 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-book-artist]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-book-artist');
      var art = self.master.artists.find(function (item) { return item.id === id; });
      if (!art) return;
      if (self.state.concert.lineupIds.length >= 5) {
        self.showToast('Slot line-up panggung sudah penuh (maksimal 5 penampil).', 'warning');
        return;
      }
      var fee = Number(art.fee);
      if (self.state.cash < fee) {
        self.showToast('Kas tidak mencukupi fee kontrak ' + art.name, 'error');
        return;
      }

      var chance = Number(art.booking_chance || 1.0);
      if (chance < 1.0 && Math.random() > chance) {
        var lobbyFee = Math.round(fee * 0.08);
        self.state.cash = Math.max(0, self.state.cash - lobbyFee);
        self.showToast('⚠️ Lobi ditolak manajemen ' + art.name + '! Biaya negosiasi hangus ' + self.formatIDR(lobbyFee), 'warning');
        self.syncAndRefresh();
        return;
      }

      self.state.cash -= fee;
      self.state.concert.lineupIds.push(art.id);
      self.state.concert.hype = Math.min(100, self.state.concert.hype + Math.round(art.popularity * 0.35));
      self.rebuild3DScene();

      if (art.rarity_tier === 'MYTHIC_ELUSIVE') {
        self.showToast('🌟 JACKPOT LANGKA! ' + art.name + ' setuju tampil! Pengali sponsor naik menjadi ' + art.sponsor_multiplier + 'x!', 'success');
      } else {
        self.showToast('🎤 ' + art.name + ' resmi bergabung di Line-Up!', 'success');
      }
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-sign-sponsor]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-sign-sponsor');
      var sp = self.master.sponsors.find(function (item) { return item.id === id; });
      if (!sp || self.state.concert.sponsorIds.indexOf(id) !== -1) return;

      var mult = self.getSponsorMultiplier();
      var totalPayout = Math.round(Number(sp.payout) * mult);
      self.state.concert.sponsorIds.push(id);
      self.state.cash += totalPayout;
      self.showToast('🤝 Dana sponsor ' + sp.name + ' cair: +' + self.formatIDR(totalPayout), 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-take-loan]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-take-loan');
      var b = self.master.banks.find(function (item) { return item.id === id; });
      if (!b || self.state.activeLoan) return;
      var totalRepay = Math.round(Number(b.amount) * (1 + Number(b.interest_rate)));
      self.state.cash += Number(b.amount);
      self.state.activeLoan = {
        bank_name: b.bank_name,
        remaining: totalRepay,
        dailyInstallment: Math.ceil(totalRepay / Number(b.tenor_days)),
        daysLeft: Number(b.tenor_days)
      };
      self.showToast('🏦 Pinjaman ' + b.bank_name + ' cair: +' + self.formatIDR(b.amount), 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-repay-loan]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!self.state.activeLoan) return;
      var rem = self.state.activeLoan.remaining;
      if (self.state.cash < rem) {
        self.showToast('Kas belum cukup untuk pelunasan penuh.', 'error');
        return;
      }
      self.state.cash -= rem;
      self.state.activeLoan = null;
      self.showToast('Pinjaman bank lunas sepenuhnya!', 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-ticket-delta]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var delta = Number(this.getAttribute('data-ticket-delta'));
      self.state.concert.ticketPrice = Math.max(25000, self.state.concert.ticketPrice + delta);
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-promo-type]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var type = this.getAttribute('data-promo-type');
      var cost = type === 'billboard' ? 8000000 : 2000000;
      var hypeGain = type === 'billboard' ? 24 : 10;
      if (self.state.cash < cost) {
        self.showToast('Kas tidak cukup untuk biaya promosi!', 'error');
        return;
      }
      self.state.cash -= cost;
      self.state.concert.hype = Math.min(100, self.state.concert.hype + hypeGain);
      self.sellDailyTickets(type === 'billboard' ? 1.8 : 1.35);
      self.showToast('Promosi berhasil! Hype melonjak ke ' + Math.round(self.state.concert.hype) + '%', 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-upgrade-portal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var upgradeCosts = [12000000, 45000000, 150000000, 0];
      var lvl = self.state.portalLevel || 0;
      if (lvl >= 3) return;
      var cost = upgradeCosts[lvl];
      if (self.state.cash < cost) {
        self.showToast('Kas tidak cukup untuk upgrade website agensi.', 'error');
        return;
      }
      self.state.cash -= cost;
      self.state.portalLevel = lvl + 1;
      self.showToast('🌐 Website ticketing ' + self.agency.portal_domain + ' naik ke Level ' + self.state.portalLevel + '!', 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-topup-idx]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var idx = Number(this.getAttribute('data-topup-idx'));
      var packages = [
        { name: 'Paket Modal Pemula', idr: 10000, reward: 50000000 },
        { name: 'Paket Festival Nasional', idr: 25000, reward: 200000000 },
        { name: 'Paket Tur Stadion Sultan', idr: 50000, reward: 1000000000 }
      ];
      var pkg = packages[idx];
      if (!pkg) return;

      try {
        var order = await self.db.createTopupOrder(self.agency.agency_slug, pkg.name, pkg.idr, pkg.reward);
        var qrisBox = document.getElementById('qris-payment-box');
        if (qrisBox) {
          qrisBox.classList.remove('hidden');
          qrisBox.innerHTML = '<div class="font-bold text-sky-300 mb-1">Invoice QRIS: ' + order.order_id + '</div>' +
            '<p class="text-slate-300 mb-2">Nominal: <strong>Rp ' + pkg.idr.toLocaleString('id-ID') + '</strong> → Kas Game <strong>+' + self.formatIDR(pkg.reward) + '</strong></p>' +
            '<button id="btn-confirm-qris" class="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold">Konfirmasi Pembayaran QRIS Selesai</button>';

          document.getElementById('btn-confirm-qris').addEventListener('click', async function () {
            await self.db.confirmTopupOrder(order.order_id);
            self.state.cash += pkg.reward;
            qrisBox.classList.add('hidden');
            self.showToast('Top-Up QRIS Berhasil! +' + self.formatIDR(pkg.reward) + ' masuk ke kas.', 'success');
            self.syncAndRefresh();
          });
        }
      } catch (err) {
        self.showToast('Gagal membuat tagihan QRIS: ' + err.message, 'error');
      }
    });
  });
};

StageCraftApp.prototype.sellDailyTickets = function (demandBoost) {
  var venue = this.getSelectedVenue();
  var lineup = this.getLineupArtists();
  if (lineup.length === 0) return 0;

  var totalPop = lineup.reduce(function (sum, a) { return sum + Number(a.popularity || 20); }, 0);
  var fairPrice = 80000 + totalPop * 6500;
  var priceRatio = Math.max(0.25, Math.min(1.6, fairPrice / Math.max(25000, this.state.concert.ticketPrice)));

  var rawSales = Math.round((totalPop * 6 + this.state.concert.hype * 8) * priceRatio * (demandBoost || 1.0));
  var remainingCap = Math.max(0, venue.capacity - this.state.concert.ticketsSold);
  var soldToday = Math.min(remainingCap, Math.max(5, rawSales));

  var feeRates = [0.20, 0.10, 0.05, 0.00];
  var netRatio = 1 - feeRates[this.state.portalLevel || 0];
  var netIncome = Math.round(soldToday * this.state.concert.ticketPrice * netRatio);

  this.state.concert.ticketsSold += soldToday;
  this.state.totalTicketsSold += soldToday;
  this.state.cash += netIncome;

  if (soldToday > 0) {
    this.rebuild3DScene();
  }
  return soldToday;
};

StageCraftApp.prototype.advanceDay = function () {
  this.state.day += 1;

  if (this.state.activeLoan) {
    var pay = Math.min(this.state.activeLoan.remaining, this.state.activeLoan.dailyInstallment);
    this.state.cash -= pay;
    this.state.activeLoan.remaining -= pay;
    this.state.activeLoan.daysLeft -= 1;
    if (this.state.activeLoan.remaining <= 0 || this.state.activeLoan.daysLeft <= 0) {
      this.state.activeLoan = null;
      this.showToast('Cicilan bank telah lunas!', 'success');
    }
  }

  var dailyEvents = this.master.events.filter(function (e) { return e.event_scope === 'DAILY'; });
  var demandMult = 1.0;
  if (dailyEvents.length > 0 && Math.random() < 0.65) {
    var ev = dailyEvents[Math.floor(Math.random() * dailyEvents.length)];
    this.state.concert.hype = Math.max(5, Math.min(100, this.state.concert.hype + Number(ev.hype_delta || 0)));
    this.state.cash += Number(ev.cash_delta || 0);
    demandMult = Number(ev.ticket_demand_multiplier || 1.0);
    this.showToast(ev.title + ' — ' + ev.description, ev.event_type === 'POSITIVE' ? 'success' : 'warning');
  }

  var sold = this.sellDailyTickets(demandMult);
  if (sold > 0) {
    this.showToast('Hari ke-' + this.state.day + ': Terjual ' + sold + ' tiket baru!', 'info');
  }

  if (this.state.activeProposal && this.state.concert.daysRemaining > 0) {
    this.state.concert.daysRemaining -= 1;
    if (this.state.concert.daysRemaining === 0) {
      this.showToast('⏰ Hari-H Tender telah tiba! Segera klik "Gelar Konser"!', 'warning');
    }
  }

  this.syncAndRefresh();
};

StageCraftApp.prototype.startLiveConcert = function () {
  if (this.state.concert.lineupIds.length === 0) {
    this.showToast('Kontrak minimal 1 artis terlebih dahulu!', 'error');
    return;
  }

  var modal = document.getElementById('live-concert-modal');
  if (modal) modal.classList.remove('hidden');

  this.venueBuilder.isLiveMode = true;
  this.production.isLiveMode = true;
  this.charBuilder.isLiveMode = true;
  this.sceneManager.setCameraPreset('stage');
  this.venueBuilder.triggerPyro();

  var progress = 0;
  var euphoria = Math.min(95, 55 + Math.round(this.state.concert.hype * 0.35));
  var self = this;

  var incidents = this.master.events.filter(function (e) { return e.event_scope === 'LIVE_INCIDENT'; });
  var incidentShown = false;

  var updateLiveUI = function () {
    var bar = document.getElementById('live-progress-bar');
    var euphTxt = document.getElementById('live-euphoria-text');
    if (bar) bar.style.width = progress + '%';
    if (euphTxt) euphTxt.textContent = 'Euforia Penonton: ' + euphoria + '%';
  };
  updateLiveUI();

  if (this.liveTimer) clearInterval(this.liveTimer);
  this.liveTimer = setInterval(function () {
    progress += 10;
    if (progress % 30 === 0) {
      self.venueBuilder.triggerPyro();
    }

    if (progress === 50 && !incidentShown && incidents.length > 0) {
      incidentShown = true;
      var inc = incidents[Math.floor(Math.random() * incidents.length)];
      var incBox = document.getElementById('live-incident-box');
      if (incBox) {
        incBox.classList.remove('hidden');
        incBox.innerHTML = '<div class="text-xs font-bold text-amber-300">' + inc.title + '</div>' +
          '<p class="text-[11px] text-slate-300 mt-0.5">' + inc.description + '</p>' +
          '<button id="btn-mitigate-incident" class="mt-2 px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-extrabold">Tangani Sekarang (' + self.formatIDR(inc.mitigation_cost) + ')</button>';

        document.getElementById('btn-mitigate-incident').addEventListener('click', function () {
          if (self.state.cash >= Number(inc.mitigation_cost)) {
            self.state.cash -= Number(inc.mitigation_cost);
            euphoria = Math.min(100, euphoria + Number(inc.euphoria_bonus || 8));
            self.venueBuilder.triggerPyro();
            incBox.classList.add('hidden');
            updateLiveUI();
          }
        });
      }
    }

    updateLiveUI();

    if (progress >= 100) {
      clearInterval(self.liveTimer);
      self.finishLiveConcert(euphoria);
    }
  }, 900);
};

StageCraftApp.prototype.finishLiveConcert = function (finalEuphoria) {
  this.venueBuilder.isLiveMode = false;
  this.production.isLiveMode = false;
  this.charBuilder.isLiveMode = false;
  this.sceneManager.setCameraPreset('overview');

  var modal = document.getElementById('live-concert-modal');
  if (modal) modal.classList.add('hidden');
  var incBox = document.getElementById('live-incident-box');
  if (incBox) incBox.classList.add('hidden');

  var lineup = this.getLineupArtists();
  var extraRep = lineup.reduce(function (sum, a) { return sum + Number(a.bonus_reputation || 0); }, 0);
  var baseRepGain = finalEuphoria >= 75 ? 0.35 : finalEuphoria >= 50 ? 0.15 : -0.15;
  var totalRepGain = baseRepGain + extraRep;

  this.state.reputation = Math.max(1.0, Math.min(5.0, this.state.reputation + totalRepGain));
  this.state.completedConcerts += 1;

  if (this.state.activeProposal) {
    var p = this.state.activeProposal;
    if (this.state.concert.ticketsSold >= Number(p.req_min_tickets)) {
      var remainingPay = Number(p.budget_payout) - Number(p.down_payment);
      this.state.cash += remainingPay;
      this.showToast('🎉 Tender "' + p.event_name + '" Sukses! Pelunasan +' + this.formatIDR(remainingPay), 'success');
    } else {
      this.showToast('⚠️ Target tiket tender belum tercapai, pelunasan akhir dibatalkan klien.', 'warning');
    }
    this.state.activeProposal = null;
  }

  this.state.concert.lineupIds = [];
  this.state.concert.sponsorIds = [];
  this.state.concert.ticketsSold = 0;
  this.state.concert.hype = 15;

  this.rebuild3DScene();
  this.showToast('Konser Selesai! Euforia ' + finalEuphoria + '% • Perubahan Reputasi: ' + (totalRepGain >= 0 ? '+' : '') + totalRepGain.toFixed(2) + ' ★', 'success');
  this.syncAndRefresh();
};

var stageCraftApp = new StageCraftApp();
window.stageCraftApp = stageCraftApp;

export { StageCraftApp, stageCraftApp };
