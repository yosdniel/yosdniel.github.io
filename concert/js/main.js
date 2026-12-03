import { SupabaseService } from './supabaseService.js?v=11';
import { ManagementEngine, STUDIO_THEMES, FURNITURE_CATALOG } from './managementEngine.js?v=2';
import { SceneManager } from './engine3d/sceneManager.js?v=14';
import { VenueBuilder } from './engine3d/venueBuilder.js?v=15';
import { CharacterBuilder } from './engine3d/characterBuilder.js?v=12';
import { ProductionBuilder } from './engine3d/productionBuilder.js?v=15';

function StageCraftApp() {
  this.db = null;
  this.agency = null;
  this.master = {
    venues: [],
    equipment: [],
    artists: [],
    sponsors: [],
    proposals: [],
    missions: [],
    events: [],
    officeTiers: [],
    staffCandidates: []
  };

  this.activeTab = 'office';
  this.viewMode = 'OFFICE';
  this.activeCameraPreset = 'overview';
  this.liveTimer = null;

  this.state = {
    day: 1,
    cash: 25000000,
    reputation: 1.0,
    totalTicketsSold: 0,
    completedConcerts: 0,
    portalLevel: 0,
    claimedMissions: [],
    activeProposal: null,
    concert: {
      venueId: 'ven_ruko_stage',
      stageEqId: null,
      soundEqId: null,
      lightEqId: null,
      fxEqId: null,
      lineupIds: [],
      sponsorIds: [],
      ticketPrice: 125000,
      ticketsSold: 0,
      hype: 15,
      daysRemaining: 14
    },
    mgmt: null
  };

  var self = this;
  this.mgmt = new ManagementEngine({
    onTimeTick: function (day, progress, clockStr, phase) {
      self.state.day = day;
      self._updateClockHUD(day, clockStr, phase);
      if (self.sceneManager && self.sceneManager.currentTimePhase !== phase) {
        self.sceneManager.updateTimeOfDayLighting(phase);
      }
    },
    onDayAdvanced: function (day) {
      self._onInGameDayAdvanced(day);
    },
    onMonthBilling: function (bill) {
      self.showToast(
        'Tagihan Bulanan (30 Hari): Sewa ' + self.formatIDR(bill.rent) +
        ' + Gaji Kru ' + self.formatIDR(bill.staffSalaries) +
        (bill.loanInterest > 0 ? ' + Bunga Bank ' + self.formatIDR(bill.loanInterest) : '') +
        ' = ' + self.formatIDR(bill.totalBill),
        bill.cashAfter < 0 ? 'error' : 'warning'
      );
      if (bill.cashAfter < 0) {
        self.showToast('Peringatan Defisit Kas! Defisit beruntun: ' + bill.consecutiveDeficits + '/3', 'error');
      }
    },
    onBankruptcy: function () {
      self._handleBankruptcyGameOver();
    },
    onAutoSwitchToVenue: function (currentDay, daysLeft) {
      self.switchViewMode('VENUE', false);
      self.showToast('H-' + daysLeft + ' menuju Hari-H Konser (Hari ke-' + currentDay + ')! Tampilan 3D otomatis beralih ke Venue.', 'info');
    }
  });

  this.sceneManager = null;
  this.venueBuilder = null;
  this.charBuilder = null;
  this.production = null;
}

StageCraftApp.prototype._refreshIcons = function () {
  if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
};

StageCraftApp.prototype.formatIDR = function (amount) {
  var num = Number(amount) || 0;
  var sign = num < 0 ? '-' : '';
  return sign + 'Rp ' + Math.abs(Math.round(num)).toLocaleString('id-ID');
};

StageCraftApp.prototype.showToast = function (message, type) {
  type = type || 'info';
  var container = document.getElementById('toast-container');
  if (!container) return;

  var palette = {
    success: { border: 'border-emerald-400/50 bg-emerald-950/90 text-emerald-200', icon: 'check-circle-2' },
    error: { border: 'border-rose-400/50 bg-rose-950/90 text-rose-200', icon: 'alert-circle' },
    warning: { border: 'border-amber-400/50 bg-amber-950/90 text-amber-200', icon: 'alert-triangle' },
    info: { border: 'border-sky-400/50 bg-sky-950/90 text-sky-200', icon: 'info' }
  };
  var style = palette[type] || palette.info;

  var el = document.createElement('div');
  el.className = 'pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl border shadow-xl text-xs font-medium transition-all duration-300 ' + style.border;
  el.innerHTML = '<i data-lucide="' + style.icon + '" class="w-4 h-4 shrink-0 mt-0.5"></i><div class="flex-1 leading-relaxed">' + message + '</div>';
  container.appendChild(el);
  this._refreshIcons();

  setTimeout(function () {
    el.classList.add('opacity-0', 'translate-x-2');
    setTimeout(function () { el.remove(); }, 300);
  }, 4200);
};

StageCraftApp.prototype.init = async function () {
  this.db = new SupabaseService();
  this.master = await this.db.getMasterData();

  if (!this.sceneManager) {
    this.sceneManager = new SceneManager('canvas-container');
    this.venueBuilder = new VenueBuilder(this.sceneManager);
    this.charBuilder = new CharacterBuilder(this.sceneManager);
    this.production = new ProductionBuilder(this.sceneManager);

    var self = this;
    this.sceneManager.registerUpdatable(function (elapsed, dt) {
      self.mgmt.update(dt, self.state.mgmt, self.state);
      if (self.venueBuilder && typeof self.venueBuilder.update === 'function') {
        self.venueBuilder.update(elapsed, dt);
      }
      if (self.charBuilder && typeof self.charBuilder.update === 'function') {
        self.charBuilder.update(elapsed, dt);
      }
      if (self.production && typeof self.production.update === 'function') {
        self.production.update(elapsed, dt);
      }
    });
  }

  this._bindStaticUI();

  var savedSlug = localStorage.getItem('stagecraft_active_slug');
  if (savedSlug) {
    var existing = await this.db.getAgencyBySlug(savedSlug);
    if (existing) {
      await this.bootAgencySession(existing.agency_slug);
      return;
    }
  }

  this.state.mgmt = this.mgmt.createInitialMgmtState({});
  this.rebuild3DScene();
  this.switchViewMode('OFFICE', false);
  this.updateHUD();
};

StageCraftApp.prototype.bootAgencySession = async function (agencySlug) {
  var row = await this.db.getAgencyBySlug(agencySlug);
  if (!row) {
    throw new Error('Data agensi "' + agencySlug + '" tidak ditemukan.');
  }

  this.agency = row;
  localStorage.setItem('stagecraft_active_slug', row.agency_slug);

  var savedGame = row.saved_game_state && typeof row.saved_game_state === 'object'
    ? row.saved_game_state
    : {};

  this.state.day = Number(row.in_game_day) || Number(savedGame.day) || 1;
  this.state.cash = Number(row.cash) || Number(savedGame.cash) || 25000000;
  this.state.reputation = Number(row.reputation) || Number(savedGame.reputation) || 1.0;
  this.state.totalTicketsSold = Number(savedGame.totalTicketsSold) || 0;
  this.state.completedConcerts = Number(savedGame.completedConcerts) || 0;
  this.state.portalLevel = Number(savedGame.portalLevel) || 0;
  this.state.claimedMissions = Array.isArray(savedGame.claimedMissions) ? savedGame.claimedMissions : [];
  this.state.activeProposal = savedGame.activeProposal || null;

  var defaultVenueId = (this.master.venues[0] && this.master.venues[0].id) || 'ven_ruko_stage';
  var cSaved = savedGame.concert || {};
  this.state.concert = {
    venueId: cSaved.venueId || defaultVenueId,
    stageEqId: cSaved.stageEqId || null,
    soundEqId: cSaved.soundEqId || null,
    lightEqId: cSaved.lightEqId || null,
    fxEqId: cSaved.fxEqId || null,
    lineupIds: Array.isArray(cSaved.lineupIds) ? cSaved.lineupIds : [],
    sponsorIds: Array.isArray(cSaved.sponsorIds) ? cSaved.sponsorIds : [],
    ticketPrice: Number(cSaved.ticketPrice) || 125000,
    ticketsSold: Number(cSaved.ticketsSold) || 0,
    hype: Number(cSaved.hype) || 15,
    daysRemaining: Number(cSaved.daysRemaining) || 14
  };

  this.state.mgmt = this.mgmt.createInitialMgmtState({
    in_game_day: row.in_game_day || this.state.day,
    day_progress: row.day_progress || 0,
    office_tier: row.office_tier || 1,
    office_theme: row.office_theme || 'modern_dark',
    furniture_layout: row.furniture_layout || [],
    bank_loan_balance: row.bank_loan_balance || 0,
    consecutive_deficits: row.consecutive_deficits || 0,
    last_billing_day: row.last_billing_day || 0
  });

  if (savedGame.mgmt && typeof savedGame.mgmt === 'object') {
    this.state.mgmt.contracts = Array.isArray(savedGame.mgmt.contracts) ? savedGame.mgmt.contracts : [];
    this.state.mgmt.artistHistory = savedGame.mgmt.artistHistory || {};
    this.state.mgmt.activeSponsorSearches = Array.isArray(savedGame.mgmt.activeSponsorSearches) ? savedGame.mgmt.activeSponsorSearches : [];
    if (savedGame.mgmt.concertSchedule && typeof savedGame.mgmt.concertSchedule === 'object') {
      this.state.mgmt.concertSchedule = savedGame.mgmt.concertSchedule;
    }
  }

  var dbStaff = await this.db.getAgencyStaff(row.agency_slug);
  this.state.mgmt.hiredStaff = dbStaff;

  document.getElementById('onboarding-modal')?.classList.add('hidden');
  document.getElementById('game-hud')?.classList.remove('hidden');
  document.getElementById('management-dock')?.classList.remove('hidden');

  this.rebuild3DScene();
  this.switchViewMode('OFFICE', false);
  this.renderActiveTab();
  this.updateHUD();
  this._refreshIcons();
};

StageCraftApp.prototype._bindStaticUI = function () {
  var self = this;

  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tab = this.getAttribute('data-tab');
      if (!tab) return;
      self.activeTab = tab;
      self.renderActiveTab();
    });
  });

  document.querySelectorAll('[data-viewmode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = this.getAttribute('data-viewmode');
      self.switchViewMode(mode, true);
    });
  });

  document.querySelectorAll('.cam-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var preset = this.getAttribute('data-cam') || 'overview';
      self.activeCameraPreset = preset;
      if (self.sceneManager) {
        self.sceneManager.setCameraPreset(preset);
      }
      self._highlightCameraButtons(preset);
    });
  });

  document.querySelectorAll('[data-timescale]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var scale = Number(this.getAttribute('data-timescale'));
      self.mgmt.setTimeScale(scale);
      self._highlightTimeScaleButtons(scale);
      self.showToast(scale === 0 ? 'Waktu dijeda (Pause)' : 'Kecepatan waktu diatur ke ' + scale + 'x', 'info');
    });
  });

  document.getElementById('btn-next-day')?.addEventListener('click', function () {
    self.advanceDay();
  });

  document.getElementById('btn-launch-concert')?.addEventListener('click', function () {
    self.startLiveConcert();
  });

  document.getElementById('btn-switch-account')?.addEventListener('click', function () {
    localStorage.removeItem('stagecraft_active_slug');
    location.reload();
  });
};

StageCraftApp.prototype._highlightViewModeButtons = function (mode) {
  document.querySelectorAll('[data-viewmode]').forEach(function (btn) {
    var isActive = btn.getAttribute('data-viewmode') === mode;
    btn.className = isActive
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-600 text-white transition whitespace-nowrap inline-flex items-center gap-1'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800/80 text-slate-300 hover:text-white transition whitespace-nowrap inline-flex items-center gap-1';
  });
};

StageCraftApp.prototype._highlightCameraButtons = function (preset) {
  document.querySelectorAll('.cam-btn').forEach(function (btn) {
    var active = btn.getAttribute('data-cam') === preset;
    btn.className = active
      ? 'cam-btn px-2.5 py-1 rounded-xl text-[11px] font-semibold glass-panel border border-sky-400/50 bg-sky-500/20 text-sky-200 whitespace-nowrap transition inline-flex items-center gap-1'
      : 'cam-btn px-2.5 py-1 rounded-xl text-[11px] font-semibold glass-panel border border-slate-700/70 text-slate-300 hover:border-sky-400/35 whitespace-nowrap transition inline-flex items-center gap-1';
  });
};

StageCraftApp.prototype._highlightTimeScaleButtons = function (scale) {
  document.querySelectorAll('[data-timescale]').forEach(function (btn) {
    var val = Number(btn.getAttribute('data-timescale'));
    var active = val === scale;
    btn.className = val === 0
      ? (active
          ? 'px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-amber-600 text-white transition inline-flex items-center'
          : 'px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300 hover:text-white transition inline-flex items-center')
      : (active
          ? 'px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-indigo-600 text-white transition'
          : 'px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-slate-800/80 text-slate-300 hover:text-white transition');
  });
};

StageCraftApp.prototype.switchViewMode = function (mode, showFeedback) {
  this.viewMode = mode === 'VENUE' ? 'VENUE' : 'OFFICE';
  this._highlightViewModeButtons(this.viewMode);

  if (this.sceneManager) {
    var mgmt = this.state.mgmt || {};
    this.sceneManager.setViewMode(this.viewMode, {
      officeTier: mgmt.officeTier || 1,
      officeTheme: mgmt.officeTheme || 'modern_dark',
      furnitureLayout: mgmt.furnitureLayout || [],
      hiredStaff: mgmt.hiredStaff || []
    });
  }

  var badge = document.getElementById('active-project-badge');
  if (badge) {
    badge.textContent = this.viewMode === 'OFFICE'
      ? 'Interior Kantor 3D (Anti-Noclip) • ' + (this.getCurrentOfficeTierObj().name || 'Tier 1')
      : 'Venue Konser 3D • ' + (this.getSelectedVenue().name || 'Venue');
  }

  if (showFeedback) {
    this.showToast(
      this.viewMode === 'OFFICE' ? 'Beralih ke tampilan Interior Kantor 3D.' : 'Beralih ke tampilan Venue Konser 3D.',
      'info'
    );
  }
  this._refreshIcons();
};

StageCraftApp.prototype.getSelectedVenue = function () {
  var vid = this.state.concert.venueId;
  return this.master.venues.find(function (v) { return v.id === vid; }) || this.master.venues[0] || {
    id: 'ven_ruko_stage',
    name: 'Hall Komunitas & Indoor Stage',
    capacity: 350,
    rental_cost: 3000000,
    min_reputation: 1.0,
    is_indoor: true
  };
};

StageCraftApp.prototype.getCurrentOfficeTierObj = function () {
  var tNum = Number(this.state.mgmt && this.state.mgmt.officeTier) || 1;
  return (this.master.officeTiers || []).find(function (t) { return Number(t.tier) === tNum; }) || {
    tier: 1,
    name: 'Tier 1 • Ruko Kecil Pinggir Jalan',
    max_staff_capacity: 1,
    max_furniture_slots: 2
  };
};

StageCraftApp.prototype.getLineupArtists = function () {
  var ids = this.state.concert.lineupIds || [];
  var self = this;
  return ids.map(function (id) {
    return self.master.artists.find(function (a) { return a.id === id; });
  }).filter(Boolean);
};

StageCraftApp.prototype.hasMythicArtist = function () {
  return this.getLineupArtists().some(function (a) {
    return String(a.tier_label || '').toUpperCase().indexOf('MYTHIC') !== -1;
  });
};

StageCraftApp.prototype.getSponsorMultiplier = function () {
  var lineup = this.getLineupArtists();
  var maxMult = 1.0;
  lineup.forEach(function (a) {
    var m = Number(a.sponsor_multiplier) || 1.0;
    if (m > maxMult) maxMult = m;
  });
  return maxMult;
};

StageCraftApp.prototype.rebuild3DScene = function () {
  if (!this.sceneManager || !this.venueBuilder || !this.charBuilder || !this.production) return;

  var venue = this.getSelectedVenue();
  var lineup = this.getLineupArtists();
  var c = this.state.concert;
  var mgmt = this.state.mgmt || {};

  var bounds = this.venueBuilder.buildVenue(venue, {
    stageEqId: c.stageEqId,
    soundEqId: c.soundEqId,
    lightEqId: c.lightEqId,
    fxEqId: c.fxEqId
  });

  this.production.buildProduction(bounds, {
    stageEqId: c.stageEqId,
    soundEqId: c.soundEqId,
    lightEqId: c.lightEqId,
    fxEqId: c.fxEqId
  });

  this.charBuilder.spawnCrowd(bounds, c.ticketsSold, venue.capacity, lineup);

  this.sceneManager.loadOfficeScene(
    mgmt.officeTier || 1,
    mgmt.officeTheme || 'modern_dark',
    mgmt.furnitureLayout || [],
    mgmt.hiredStaff || []
  );

  this.sceneManager.syncVenueChildren();
  this.sceneManager.fitToVenue(bounds);
  if (this.viewMode === 'OFFICE') {
    this.sceneManager._applyOfficeCameraBounds();
  }
  this.sceneManager.updateTimeOfDayLighting(this.mgmt.getTimePhase(mgmt.dayProgress || 0));
};

StageCraftApp.prototype._updateClockHUD = function (day, clockStr, phase) {
  var clockEl = document.getElementById('hud-clock');
  var dayEl = document.getElementById('hud-day');
  if (clockEl) clockEl.textContent = (clockStr || '08:00') + ' WIB (' + (phase || 'PAGI') + ')';
  if (dayEl) dayEl.textContent = 'Hari ke-' + (day || 1);
};

StageCraftApp.prototype.updateHUD = function () {
  var mgmt = this.state.mgmt || {};
  var tierObj = this.getCurrentOfficeTierObj();
  var venue = this.getSelectedVenue();
  var c = this.state.concert;

  var agencyEl = document.getElementById('hud-agency-name');
  var founderEl = document.getElementById('hud-founder-name');
  var uidEl = document.getElementById('hud-uid-badge');
  var repEl = document.getElementById('hud-reputation');
  var officeTierEl = document.getElementById('hud-office-tier');
  var staffCountEl = document.getElementById('hud-staff-count');
  var cashEl = document.getElementById('hud-cash');
  var hypeEl = document.getElementById('hud-hype');
  var ticketsEl = document.getElementById('hud-tickets');
  var launchBtn = document.getElementById('btn-launch-concert');

  if (this.agency) {
    if (agencyEl) agencyEl.textContent = this.agency.agency_name || 'Agensi EO';
    if (founderEl) founderEl.textContent = 'CEO: ' + (this.agency.founder_name || 'Founder');
    if (uidEl) uidEl.textContent = 'UID: ' + (this.agency.uid_code || '------');
  }
  if (repEl) repEl.textContent = Number(this.state.reputation || 1).toFixed(2);
  if (officeTierEl) officeTierEl.textContent = tierObj.name || ('Tier ' + (mgmt.officeTier || 1));
  if (staffCountEl) {
    staffCountEl.textContent = (mgmt.hiredStaff ? mgmt.hiredStaff.length : 0) + ' / ' + (tierObj.max_staff_capacity || 1) + ' Kru';
  }
  if (cashEl) cashEl.textContent = this.formatIDR(this.state.cash);
  if (hypeEl) hypeEl.textContent = Math.round(c.hype || 0) + '%';
  if (ticketsEl) ticketsEl.textContent = (c.ticketsSold || 0) + ' / ' + (venue.capacity || 0);

  this._updateClockHUD(
    mgmt.inGameDay || this.state.day || 1,
    this.mgmt.getClockString(mgmt.dayProgress || 0),
    this.mgmt.getTimePhase(mgmt.dayProgress || 0)
  );

  if (launchBtn) {
    var canLaunch = (c.lineupIds && c.lineupIds.length > 0);
    launchBtn.disabled = !canLaunch;
    launchBtn.classList.toggle('opacity-50', !canLaunch);
    launchBtn.classList.toggle('cursor-not-allowed', !canLaunch);
  }
};

StageCraftApp.prototype.syncAndRefresh = async function (skipCloudSave) {
  this.updateHUD();
  this.renderActiveTab();
  this._refreshIcons();

  if (!skipCloudSave && this.db && this.agency) {
    var mgmt = this.state.mgmt || {};
    var netWorth = (Number(this.state.cash) || 0) - (Number(mgmt.bankLoanBalance) || 0);
    await this.db.saveAgencyState(this.agency.agency_slug, {
      cash: Number(this.state.cash) || 0,
      total_net_worth: netWorth,
      reputation: Number(this.state.reputation) || 1.0,
      in_game_day: Number(mgmt.inGameDay) || Number(this.state.day) || 1,
      day_progress: Number(mgmt.dayProgress) || 0,
      office_tier: Number(mgmt.officeTier) || 1,
      office_theme: mgmt.officeTheme || 'modern_dark',
      furniture_layout: mgmt.furnitureLayout || [],
      bank_loan_balance: Number(mgmt.bankLoanBalance) || 0,
      consecutive_deficits: Number(mgmt.consecutiveDeficits) || 0,
      last_billing_day: Number(mgmt.lastBillingDay) || 0,
      saved_game_state: {
        day: Number(mgmt.inGameDay) || Number(this.state.day) || 1,
        cash: Number(this.state.cash) || 0,
        reputation: Number(this.state.reputation) || 1.0,
        totalTicketsSold: Number(this.state.totalTicketsSold) || 0,
        completedConcerts: Number(this.state.completedConcerts) || 0,
        portalLevel: Number(this.state.portalLevel) || 0,
        claimedMissions: this.state.claimedMissions || [],
        activeProposal: this.state.activeProposal || null,
        concert: this.state.concert,
        mgmt: {
          contracts: mgmt.contracts || [],
          artistHistory: mgmt.artistHistory || {},
          activeSponsorSearches: mgmt.activeSponsorSearches || [],
          concertSchedule: mgmt.concertSchedule || {}
        }
      }
    });
  }
};

StageCraftApp.prototype.renderActiveTab = function () {
  var self = this;
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    var isCurrent = btn.getAttribute('data-tab') === self.activeTab;
    btn.className = isCurrent
      ? 'tab-btn flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl border border-sky-400/60 bg-sky-500/20 text-[10px] font-extrabold text-white transition active:scale-95'
      : 'tab-btn flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl border border-slate-800/70 bg-slate-900/50 hover:bg-slate-800/70 text-[10px] font-bold text-slate-300 transition active:scale-95';
  });

  var panel = document.getElementById('tab-content-panel');
  if (!panel) return;

  var html = '';
  switch (this.activeTab) {
    case 'office':
      html = this.renderOfficeAndStaffTab();
      break;
    case 'proposals':
      html = this.renderProposalsAndMissionsTab();
      break;
    case 'venue':
      html = this.renderVenueAndGearTab();
      break;
    case 'artists':
      html = this.renderArtistsAndRidersTab();
      break;
    case 'sponsors':
      html = this.renderSponsorsAndBankTab();
      break;
    case 'tickets':
      html = this.renderTicketsAndWebTab();
      break;
    case 'topup':
      html = this.renderTopupAndLeaderboardTab();
      break;
    default:
      html = this.renderOfficeAndStaffTab();
  }

  panel.innerHTML = html;
  this._bindDynamicTabActions(panel);
  this._refreshIcons();

  if (this.activeTab === 'topup') {
    this.loadLeaderboardAsync();
  }
};

StageCraftApp.prototype.renderOfficeAndStaffTab = function () {
  var self = this;
  var mgmt = this.state.mgmt || {};
  var curTier = Number(mgmt.officeTier) || 1;
  var tierObj = this.getCurrentOfficeTierObj();
  var hiredStaff = mgmt.hiredStaff || [];
  var furniture = mgmt.furnitureLayout || [];

  var html = '<div class="space-y-4">';

  html += '<div class="p-3.5 rounded-2xl bg-slate-900/85 border border-slate-800">' +
    '<div class="flex justify-between items-center mb-2">' +
    '<h3 class="text-xs font-extrabold uppercase tracking-wider text-indigo-300">Upgrade Markas / Kantor 3D</h3>' +
    '<span class="text-[11px] font-mono text-sky-300">Aktif: Tier ' + curTier + '</span></div>' +
    '<p class="text-[11px] text-slate-400 mb-3">Kapasitas Kru: <strong class="text-white">' + hiredStaff.length + '/' + tierObj.max_staff_capacity + '</strong> • Slot Furnitur: <strong class="text-white">' + furniture.length + '/' + tierObj.max_furniture_slots + '</strong></p>' +
    '<div class="grid grid-cols-1 gap-2">';

  (this.master.officeTiers || []).forEach(function (t) {
    var tNum = Number(t.tier);
    var unlocked = curTier >= tNum;
    var isNext = tNum === curTier + 1;
    var repOk = Number(self.state.reputation) >= Number(t.min_reputation || 1);
    html += '<div class="p-2.5 rounded-xl border ' + (unlocked ? 'bg-indigo-950/30 border-indigo-500/40' : 'bg-slate-950/60 border-slate-800') + ' flex justify-between items-center gap-2">' +
      '<div><div class="text-xs font-bold text-white">' + t.name + '</div>' +
      '<div class="text-[10px] text-slate-400">Kru Maks: ' + t.max_staff_capacity + ' • Furnitur Maks: ' + t.max_furniture_slots + ' • Syarat ★ ' + t.min_reputation + '</div></div>' +
      (unlocked
        ? '<span class="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300">Aktif</span>'
        : '<button data-upgrade-office="' + tNum + '" ' + (!isNext || !repOk ? 'disabled' : '') + ' class="px-3 py-1.5 rounded-lg text-[11px] font-bold ' + (isNext && repOk ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-800 text-slate-500') + '">' + (Number(t.upgrade_cost) === 0 ? 'Gratis' : self.formatIDR(t.upgrade_cost)) + '</button>') +
      '</div>';
  });

  html += '</div>';

  if (curTier >= 4) {
    html += '<div class="mt-3 pt-3 border-t border-slate-800">' +
      '<div class="text-[11px] font-bold text-amber-300 mb-2">Kustomisasi Tema Studio Penthouse (Biaya Rp 15.000.000)</div>' +
      '<div class="grid grid-cols-3 gap-1.5">';
    Object.keys(STUDIO_THEMES).forEach(function (k) {
      var th = STUDIO_THEMES[k];
      var activeTh = mgmt.officeTheme === th.id;
      html += '<button data-apply-theme="' + th.id + '" class="py-1.5 px-2 rounded-lg text-[10px] font-bold border ' + (activeTh ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300') + '">' + th.name + '</button>';
    });
    html += '</div></div>';
  }
  html += '</div>';

  html += '<div class="p-3.5 rounded-2xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-extrabold uppercase tracking-wider text-sky-300 mb-2">Furnitur Buff Kantor (' + furniture.length + '/' + tierObj.max_furniture_slots + ')</h3>' +
    '<div class="grid grid-cols-1 gap-2">';

  FURNITURE_CATALOG.forEach(function (f) {
    var owned = furniture.some(function (slot) { return slot.furnitureId === f.id; });
    html += '<div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between items-center gap-2">' +
      '<div><div class="text-xs font-bold text-white">' + f.name + '</div>' +
      '<div class="text-[10px] text-slate-400">' + f.desc + '</div></div>' +
      '<button data-buy-furniture="' + f.id + '" ' + (owned ? 'disabled' : '') + ' class="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ' + (owned ? 'bg-emerald-600/25 text-emerald-300' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
      (owned ? 'Terpasang' : self.formatIDR(f.cost)) + '</button></div>';
  });
  html += '</div></div>';

  html += '<div class="p-3.5 rounded-2xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-extrabold uppercase tracking-wider text-emerald-300 mb-2">Tim Kru & Staff Agensi (' + hiredStaff.length + '/' + tierObj.max_staff_capacity + ')</h3>' +
    '<div class="grid grid-cols-1 gap-2">';

  (this.master.staffCandidates || []).forEach(function (cand) {
    var hired = hiredStaff.some(function (s) { return s.candidateId === cand.id; });
    html += '<div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between items-center gap-2">' +
      '<div><div class="text-xs font-bold text-white">' + cand.name + ' <span class="text-[10px] text-amber-300">• ' + cand.role_title + ' (Lv.' + cand.skill_level + ')</span></div>' +
      '<div class="text-[10px] text-slate-400">' + cand.bio + ' • Gaji: <strong class="text-slate-200">' + self.formatIDR(cand.monthly_salary) + '/bln</strong></div></div>' +
      (hired
        ? '<button data-dismiss-staff="' + cand.id + '" class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300 shrink-0">Lepas</button>'
        : '<button data-hire-staff="' + cand.id + '" class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white shrink-0">Rekrut (' + self.formatIDR(cand.hiring_fee) + ')</button>') +
      '</div>';
  });

  html += '</div></div></div>';
  return html;
};

StageCraftApp.prototype.renderProposalsAndMissionsTab = function () {
  var self = this;
  var html = '<div class="mb-4"><h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider mb-2">Proposal Tender Klien (DP + Pelunasan)</h3>' +
    '<div class="grid grid-cols-1 gap-2.5">';

  this.master.proposals.forEach(function (p) {
    var locked = self.state.reputation < Number(p.min_reputation);
    var active = self.state.activeProposal && self.state.activeProposal.id === p.id;
    html += '<div class="p-3 rounded-xl border ' + (active ? 'bg-sky-950/50 border-sky-400' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start">' +
      '<div><h4 class="text-xs font-bold text-white">' + p.event_name + '</h4>' +
      '<p class="text-[11px] text-slate-400">' + p.client_name + ' • Target: ' + p.req_min_tickets + ' tiket • Persiapan: ' + p.days_to_prepare + ' hari</p></div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300">★ ' + p.min_reputation + '</span></div>' +
      '<p class="text-[11px] text-slate-300 mt-1.5">' + p.brief + '</p>' +
      '<div class="mt-2 flex items-center justify-between text-[11px]">' +
      '<span class="text-emerald-400 font-bold">DP: ' + self.formatIDR(p.down_payment) + '</span>' +
      '<span class="text-amber-300 font-bold">Total Kontrak: ' + self.formatIDR(p.budget_payout) + '</span></div>' +
      '<button data-accept-proposal="' + p.id + '" ' + (locked || active ? 'disabled' : '') + ' class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold ' +
      (active ? 'bg-emerald-600/30 text-emerald-300' : locked ? 'bg-slate-800 text-slate-500' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
      (active ? '✓ Tender Sedang Dikerjakan' : locked ? 'Reputasi Belum Cukup' : 'Terima Proposal & Cairkan DP') +
      '</button></div>';
  });
  html += '</div></div>';

  html += '<div><h3 class="text-sm font-bold text-amber-300 uppercase tracking-wider mb-2">Misi & Target Karier</h3><div class="grid grid-cols-1 gap-2">';
  this.master.missions.forEach(function (m) {
    var claimed = self.state.claimedMissions.indexOf(m.id) !== -1;
    var currentVal = m.target_type === 'TICKETS_SOLD' ? self.state.concert.ticketsSold :
      m.target_type === 'HYPE' ? self.state.concert.hype :
      m.target_type === 'TOTAL_TICKETS' ? self.state.totalTicketsSold :
      m.target_type === 'CONCERTS_DONE' ? self.state.completedConcerts : self.state.reputation;
    var done = currentVal >= Number(m.target_value);

    html += '<div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex justify-between items-center gap-2">' +
      '<div><div class="text-xs font-bold text-white">' + m.title + '</div>' +
      '<div class="text-[11px] text-slate-400">' + m.description + '</div>' +
      '<div class="text-[10px] text-emerald-400 mt-1">Hadiah: ' + self.formatIDR(m.reward_cash) + ' • +' + m.reward_reputation + ' ★</div></div>' +
      '<button data-claim-mission="' + m.id + '" ' + (!done || claimed ? 'disabled' : '') + ' class="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ' +
      (claimed ? 'bg-slate-800 text-emerald-400' : done ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-500') + '">' +
      (claimed ? '✓ Diklaim' : done ? 'Klaim Hadiah' : Math.min(100, Math.round((currentVal / Number(m.target_value)) * 100)) + '%') +
      '</button></div>';
  });
  html += '</div></div>';
  return html;
};

StageCraftApp.prototype.renderVenueAndGearTab = function () {
  var self = this;
  var prodDiscount = Math.min(0.45, this.mgmt.getTotalBuff(this.state.mgmt, 'PRODUCTION_DISCOUNT'));
  var html = '<div class="mb-4"><h3 class="text-sm font-bold text-purple-300 uppercase tracking-wider mb-2">Pilih Venue Konser</h3>' +
    (prodDiscount > 0 ? '<div class="mb-2 text-[11px] text-emerald-300 font-bold">Diskon Produksi Tim/Kantor Aktif: -' + Math.round(prodDiscount * 100) + '%</div>' : '') +
    '<div class="grid grid-cols-1 gap-2.5">';

  this.master.venues.forEach(function (v) {
    var selected = self.state.concert.venueId === v.id;
    var locked = self.state.reputation < Number(v.min_reputation);
    html += '<div class="p-3 rounded-xl border ' + (selected ? 'bg-purple-950/50 border-purple-400' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start">' +
      '<div><h4 class="text-xs font-bold text-white">' + v.name + ' <span class="text-slate-400 font-normal">(' + v.city + ')</span></h4>' +
      '<p class="text-[11px] text-slate-400">Kapasitas: <strong class="text-sky-300">' + Number(v.capacity).toLocaleString('id-ID') + ' penonton</strong> • Sewa: <strong class="text-amber-300">' + self.formatIDR(v.rental_cost) + '</strong></p></div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300">★ ' + v.min_reputation + '</span></div>' +
      '<p class="text-[11px] text-slate-300 mt-1">' + (v.description || '') + '</p>' +
      '<button data-select-venue="' + v.id + '" ' + (selected || locked ? 'disabled' : '') + ' class="mt-2 w-full py-1.5 rounded-lg text-xs font-bold ' +
      (selected ? 'bg-purple-600/30 text-purple-300' : locked ? 'bg-slate-800 text-slate-500' : 'bg-purple-600 hover:bg-purple-500 text-white') + '">' +
      (selected ? '✓ Venue Aktif di 3D' : locked ? 'Butuh Reputasi ★ ' + v.min_reputation : 'Sewa & Pindah Venue (' + self.formatIDR(v.rental_cost) + ')') +
      '</button></div>';
  });
  html += '</div></div>';

  var categories = [
    { key: 'STAGE', label: 'Struktur Panggung (Stage)', stateKey: 'stageEqId' },
    { key: 'SOUND', label: 'Tata Suara (Sound System)', stateKey: 'soundEqId' },
    { key: 'LIGHTING', label: 'Tata Cahaya (Lighting Rig)', stateKey: 'lightEqId' },
    { key: 'FX', label: 'Efek Panggung (Pyro / Laser / FX)', stateKey: 'fxEqId' }
  ];

  categories.forEach(function (cat) {
    html += '<div class="mb-3"><h4 class="text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">' + cat.label + '</h4><div class="space-y-1.5">';
    self.master.equipment.filter(function (e) { return e.category === cat.key; }).forEach(function (eq) {
      var equipped = self.state.concert[cat.stateKey] === eq.id;
      var locked = self.state.reputation < Number(eq.min_reputation);
      var discountedCost = Math.round(Number(eq.cost) * (1 - prodDiscount));
      html += '<div class="p-2.5 rounded-xl border ' + (equipped ? 'bg-emerald-950/40 border-emerald-400/60' : 'bg-slate-900/75 border-slate-800') + ' flex justify-between items-center gap-2">' +
        '<div><div class="text-xs font-bold text-white">' + eq.name + ' <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">' + eq.tier_label + '</span></div>' +
        '<div class="text-[10px] text-slate-400">+' + Math.round(Number(eq.hype_bonus || 0) * 100) + '% Hype • Syarat ★ ' + eq.min_reputation + '</div></div>' +
        '<button data-buy-eq="' + eq.id + '" data-eq-cat="' + cat.stateKey + '" ' + (equipped || locked ? 'disabled' : '') + ' class="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ' +
        (equipped ? 'bg-emerald-600/30 text-emerald-300' : locked ? 'bg-slate-800 text-slate-500' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
        (equipped ? '✓ Terpasang' : locked ? '★ ' + eq.min_reputation : self.formatIDR(discountedCost)) + '</button></div>';
    });
    html += '</div></div>';
  });

  return html;
};

StageCraftApp.prototype.renderArtistsAndRidersTab = function () {
  var self = this;
  var contracts = (this.state.mgmt && this.state.mgmt.contracts) || [];
  var html = '';

  if (contracts.length > 0) {
    html += '<div class="mb-4"><h3 class="text-xs font-extrabold text-amber-300 uppercase tracking-wider mb-2">Kontrak Artis, Termin DP & Riders</h3><div class="space-y-2">';
    contracts.forEach(function (ctr) {
      var daysLeft = Number(ctr.dpDeadlineDay) - Number(self.state.mgmt.inGameDay);
      html += '<div class="p-3 rounded-xl bg-slate-900/90 border border-amber-500/35 space-y-2">' +
        '<div class="flex justify-between items-center">' +
        '<div class="text-xs font-bold text-white">' + ctr.artistName + ' <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-sky-300">' + ctr.status + '</span></div>' +
        '<div class="text-[11px] font-bold text-amber-300">Fee: ' + self.formatIDR(ctr.totalFee) + '</div></div>';

      if (!ctr.dpPaid && ctr.status === 'PENDING_DP') {
        html += '<div class="flex justify-between items-center text-[11px] bg-rose-950/40 border border-rose-500/30 p-2 rounded-lg">' +
          '<span class="text-rose-200">DP (' + Math.round(ctr.dpPercentage * 100) + '%): <strong>' + self.formatIDR(ctr.dpAmount) + '</strong> (Jatuh tempo: ' + Math.max(0, daysLeft) + ' hari)</span>' +
          '<button data-pay-dp="' + ctr.contractId + '" class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[10px]">Bayar DP</button></div>';
      }

      if (Array.isArray(ctr.riders) && ctr.riders.length > 0) {
        html += '<div class="space-y-1 pt-1">';
        ctr.riders.forEach(function (r) {
          html += '<div class="flex justify-between items-center text-[11px] bg-slate-950/70 px-2.5 py-1.5 rounded-lg border border-slate-800">' +
            '<span class="' + (r.fulfilled ? 'text-emerald-300 line-through' : 'text-slate-200') + '">' + r.label + '</span>' +
            (r.fulfilled
              ? '<span class="text-[10px] text-emerald-400 font-bold">✓ Terpenuhi</span>'
              : '<button data-fulfill-rider="' + ctr.contractId + '|' + r.id + '" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold">Penuhi (' + self.formatIDR(r.cost) + ')</button>') +
            '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    html += '</div></div>';
  }

  html += '<div class="flex justify-between items-center mb-2">' +
    '<h3 class="text-sm font-bold text-rose-300 uppercase tracking-wider">Katalog Artis (Line-Up: ' + (this.state.concert.lineupIds.length) + '/5)</h3>' +
    '<span class="text-[11px] text-slate-400">Reputasi: ★ ' + Number(this.state.reputation).toFixed(2) + '</span></div>' +
    '<div class="grid grid-cols-1 gap-2.5">';

  this.master.artists.forEach(function (a) {
    var hasContract = self.state.concert.lineupIds.indexOf(a.id) !== -1;
    var locked = self.state.reputation < Number(a.min_reputation);
    var isMythic = String(a.tier_label || '').toUpperCase().indexOf('MYTHIC') !== -1;
    var hist = self.state.mgmt.artistHistory && self.state.mgmt.artistHistory[a.id];

    var badgeStyle = isMythic
      ? 'bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-200
StageCraftApp.prototype.renderArtistsAndRidersTab = function () {
  var self = this;
  var contracts = (this.state.mgmt && this.state.mgmt.contracts) || [];
  var html = '';

  if (contracts.length > 0) {
    html += '<div class="mb-4"><h3 class="text-xs font-extrabold text-amber-300 uppercase tracking-wider mb-2">Kontrak Artis, Termin DP & Riders</h3><div class="space-y-2">';
    contracts.forEach(function (ctr) {
      var daysLeft = Number(ctr.dpDeadlineDay) - Number(self.state.mgmt.inGameDay);
      html += '<div class="p-3 rounded-xl bg-slate-900/90 border border-amber-500/35 space-y-2">' +
        '<div class="flex justify-between items-center">' +
        '<div class="text-xs font-bold text-white">' + ctr.artistName + ' <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-sky-300">' + ctr.status + '</span></div>' +
        '<div class="text-[11px] font-bold text-amber-300">Fee: ' + self.formatIDR(ctr.totalFee) + '</div></div>';

      if (!ctr.dpPaid && ctr.status === 'PENDING_DP') {
        html += '<div class="flex justify-between items-center text-[11px] bg-rose-950/40 border border-rose-500/30 p-2 rounded-lg">' +
          '<span class="text-rose-200">DP (' + Math.round(ctr.dpPercentage * 100) + '%): <strong>' + self.formatIDR(ctr.dpAmount) + '</strong> (Jatuh tempo: ' + Math.max(0, daysLeft) + ' hari)</span>' +
          '<button data-pay-dp="' + ctr.contractId + '" class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[10px]">Bayar DP</button></div>';
      }

      if (Array.isArray(ctr.riders) && ctr.riders.length > 0) {
        html += '<div class="space-y-1 pt-1">';
        ctr.riders.forEach(function (r) {
          html += '<div class="flex justify-between items-center text-[11px] bg-slate-950/70 px-2.5 py-1.5 rounded-lg border border-slate-800">' +
            '<span class="' + (r.fulfilled ? 'text-emerald-300 line-through' : 'text-slate-200') + '">' + r.label + '</span>' +
            (r.fulfilled
              ? '<span class="text-[10px] text-emerald-400 font-bold">✓ Terpenuhi</span>'
              : '<button data-fulfill-rider="' + ctr.contractId + '|' + r.id + '" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold">Penuhi (' + self.formatIDR(r.cost) + ')</button>') +
            '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    html += '</div></div>';
  }

  html += '<div class="flex justify-between items-center mb-2">' +
    '<h3 class="text-sm font-bold text-rose-300 uppercase tracking-wider">Katalog Artis (Line-Up: ' + (this.state.concert.lineupIds.length) + '/5)</h3>' +
    '<span class="text-[11px] text-slate-400">Reputasi: ★ ' + Number(this.state.reputation).toFixed(2) + '</span></div>' +
    '<div class="grid grid-cols-1 gap-2.5">';

  this.master.artists.forEach(function (a) {
    var hasContract = self.state.concert.lineupIds.indexOf(a.id) !== -1;
    var locked = self.state.reputation < Number(a.min_reputation);
    var isMythic = String(a.tier_label || '').toUpperCase().indexOf('MYTHIC') !== -1;
    var hist = self.state.mgmt.artistHistory && self.state.mgmt.artistHistory[a.id];

    var badgeStyle = isMythic
      ? 'bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-200 border border-amber-400/50'
      : a.origin === 'INTERNATIONAL'
      ? 'bg-purple-500/20 text-purple-300'
      : 'bg-sky-500/20 text-sky-300';

    html += '<div class="p-3 rounded-xl border ' + (hasContract ? 'bg-emerald-950/40 border-emerald-400/60' : isMythic ? 'bg-slate-900/95 border-amber-500/40' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start gap-2">' +
      '<div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded-full font-bold ' + badgeStyle + '">' + a.tier_label + ' • ' + a.origin + '</span>' +
      '<h4 class="text-xs font-bold text-white mt-1">' + a.name + ' <span class="text-slate-400 font-normal">(' + a.genre + ')</span></h4>' +
      '</div>' +
      '<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0">★ ' + a.min_reputation + '</span>' +
      '</div>' +
      '<p class="text-[11px] text-slate-400 mt-1">' + (a.backstory || a.bio || '') + '</p>' +
      (hist && hist.hesitationLevel > 0 ? '<div class="mt-1 text-[10px] text-rose-400 font-bold">Artis Ragu (Pernah Gagal DP ' + hist.defaultCount + 'x — Syarat DP awal lebih tinggi)</div>' : '') +
      '<div class="mt-2 flex flex-wrap gap-2 text-[10px] text-slate-300">' +
      '<span>Fee: <strong class="text-amber-300">' + self.formatIDR(a.fee) + '</strong></span>' +
      '<span>• Kru Artis: <strong>' + (a.crew_count || 6) + ' org</strong></span>' +
      '<span>• Pop: <strong>' + a.popularity + '</strong></span>' +
      (Number(a.sponsor_multiplier) > 1 ? '<span class="text-emerald-300 font-bold">• Sponsor ' + a.sponsor_multiplier + 'x</span>' : '') +
      '</div>' +
      '<button data-book-artist="' + a.id + '" ' + (hasContract || locked ? 'disabled' : '') + ' class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold ' +
      (hasContract ? 'bg-emerald-600/30 text-emerald-300' : locked ? 'bg-slate-800 text-slate-500' : isMythic ? 'bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-90 text-white' : 'bg-sky-600 hover:bg-sky-500 text-white') + '">' +
      (hasContract ? '✓ Dalam Kontrak / Line-Up' : locked ? 'Butuh Reputasi ★ ' + a.min_reputation : 'Ajukan Negosiasi Kontrak (' + self.formatIDR(a.fee) + ')') +
      '</button></div>';
  });

  html += '</div>';
  return html;
};

StageCraftApp.prototype.renderSponsorsAndBankTab = function () {
  var self = this;
  var mult = this.getSponsorMultiplier();
  var hasMythic = this.hasMythicArtist();
  var activeSearches = this.state.mgmt.activeSponsorSearches || [];

  var html = '<div class="mb-4"><div class="flex justify-between items-center mb-2">' +
    '<h3 class="text-sm font-bold text-emerald-300 uppercase tracking-wider">Sponsor Inbound & Outbound</h3>' +
    '<span class="text-xs text-amber-300 font-bold">Pengali Artis: ' + mult.toFixed(2) + 'x</span></div>' +
    '<div class="grid grid-cols-1 gap-2.5">';

  this.master.sponsors.forEach(function (sp) {
    var signed = self.state.concert.sponsorIds.indexOf(sp.id) !== -1;
    var isOutbound = sp.acquisition_type === 'OUTBOUND';
    var searchItem = activeSearches.find(function (s) { return s.sponsorId === sp.id; });
    var repLocked = self.state.reputation < Number(sp.min_reputation) || self.state.concert.hype < Number(sp.min_hype);
    var mythicLocked = sp.requires_mythic_artist && !hasMythic;
    var finalPayout = Math.round(Number(sp.payout) * mult);

    var isSovereign = sp.sponsor_tier === 'SOVEREIGN_TITLE';
    var isMain = sp.sponsor_tier === 'MAIN_SPONSOR';

    var actionBtnHtml = '';
    if (signed) {
      actionBtnHtml = '<button disabled class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold bg-emerald-600/30 text-emerald-300">✓ Sponsor Aktif</button>';
    } else if (mythicLocked) {
      actionBtnHtml = '<button disabled class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold bg-slate-800 text-slate-500">Wajib Kontrak Artis Mythic Elusive</button>';
    } else if (repLocked) {
      actionBtnHtml = '<button disabled class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold bg-slate-800 text-slate-500">Syarat Reputasi / Hype Belum Cukup</button>';
    } else if (isOutbound) {
      if (searchItem && searchItem.readyToClaim) {
        actionBtnHtml = '<button data-claim-outbound="' + sp.id + '" class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-slate-950">Buka Hasil Pitching Sponsor</button>';
      } else if (searchItem) {
        var remDays = Math.max(0, searchItem.finishDay - self.state.mgmt.inGameDay);
        actionBtnHtml = '<button disabled class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold bg-indigo-950 text-indigo-300 border border-indigo-500/40">Sedang Pitching (' + remDays + ' Hari Lagi • ' + Math.round(searchItem.successChance * 100) + '%)</button>';
      } else {
        actionBtnHtml = '<button data-pitch-outbound="' + sp.id + '" class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white">Kirim Proposal Pitching (' + self.formatIDR(sp.search_cost || 5000000) + ' • ' + (sp.search_days || 3) + ' Hari)</button>';
      }
    } else {
      actionBtnHtml = '<button data-sign-sponsor="' + sp.id + '" class="mt-2.5 w-full py-1.5 rounded-lg text-xs font-bold ' +
        (isSovereign ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-emerald-600 hover:bg-emerald-500 text-white') + '">Teken Kontrak Sponsor (Inbound)</button>';
    }

    html += '<div class="p-3 rounded-xl border ' + (signed ? 'bg-emerald-950/50 border-emerald-400' : isSovereign ? 'bg-amber-950/25 border-amber-400/50' : 'bg-slate-900/80 border-slate-800') + '">' +
      '<div class="flex justify-between items-start">' +
      '<div><span class="text-[10px] px-2 py-0.5 rounded font-bold ' + (isSovereign ? 'bg-amber-500/30 text-amber-200' : isMain ? 'bg-indigo-500/30 text-indigo-200' : 'bg-slate-800 text-slate-300') + '">' + sp.sponsor_tier + '</span> ' +
      '<span class="text-[10px] px-1.5 py-0.5 rounded ' + (isOutbound ? 'bg-purple-500/20 text-purple-300' : 'bg-emerald-500/20 text-emerald-300') + '">' + (isOutbound ? 'OUTBOUND' : 'INBOUND') + '</span>' +
      '<h4 class="text-xs font-bold text-white mt-1">' + sp.name + '</h4>' +
      '<p class="text-[11px] text-slate-400">' + sp.category + ' • Syarat: ★ ' + sp.min_reputation + ' & Hype ' + sp.min_hype + '%</p></div>' +
      '<div class="text-right"><div class="text-xs font-extrabold text-emerald-400">' + self.formatIDR(finalPayout) + '</div>' +
      (mult > 1 ? '<div class="text-[10px] text-amber-300">(Dasar ' + self.formatIDR(sp.payout) + ')</div>' : '') + '</div></div>' +
      actionBtnHtml + '</div>';
  });
  html += '</div></div>';

  var maxLoan = (this.state.mgmt.officeTier || 1) * 150000000;
  var curDebt = Number(this.state.mgmt.bankLoanBalance || 0);

  html += '<div><h3 class="text-sm font-bold text-sky-300 uppercase tracking-wider mb-2">Fasilitas Kredit & Pinjaman Bank</h3>' +
    '<div class="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800 space-y-2.5">' +
    '<div class="flex justify-between text-xs"><span class="text-slate-400">Hutang Bank Aktif (Bunga 5% / 30 Hari):</span><strong class="text-rose-400">' + this.formatIDR(curDebt) + '</strong></div>' +
    '<div class="flex justify-between text-xs"><span class="text-slate-400">Sisa Limit Kredit (Kantor Tier ' + this.state.mgmt.officeTier + '):</span><strong class="text-emerald-400">' + this.formatIDR(Math.max(0, maxLoan - curDebt)) + '</strong></div>' +
    '<div class="grid grid-cols-2 gap-2 pt-1">' +
    '<button data-mgmt-loan="25000000" class="py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold">Pinjam Rp 25 Jt</button>' +
    '<button data-mgmt-loan="100000000" class="py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold">Pinjam Rp 100 Jt</button>' +
    '</div>' +
    (curDebt > 0
      ? '<button data-mgmt-repay="1" class="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">Cicil / Lunasi Hutang dari Kas</button>'
      : '') +
    '</div></div>';

  return html;
};

StageCraftApp.prototype.renderTicketsAndWebTab = function () {
  var c = this.state.concert;
  var sched = this.state.mgmt.concertSchedule || {};
  var venue = this.getSelectedVenue();
  var feeRates = [0.20, 0.10, 0.05, 0.00];
  var upgradeCosts = [12000000, 45000000, 150000000, 0];
  var lvl = this.state.portalLevel || 0;
  var currentFeePct = Math.round(feeRates[lvl] * 100);

  return '<div class="space-y-3">' +
    '<div class="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">Penjadwalan Hari-H Konser</h3>' +
    (sched.isPlanned
      ? '<div class="text-xs text-slate-300">Konser dijadwalkan pada <strong class="text-amber-300">Hari ke-' + sched.targetShowDay + '</strong> (Sisa <strong class="text-sky-300">' + Math.max(0, sched.daysRemaining) + ' hari</strong> • Otomatis pindah ke Venue saat H-7).</div>'
      : '<div class="flex items-center justify-between gap-2"><span class="text-xs text-slate-300">Belum ada jadwal resmi konser.</span>' +
        '<button data-schedule-concert="14" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">Jadwalkan H+14 Hari</button></div>') +
    '</div>' +

    '<div class="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-bold text-sky-300 uppercase tracking-wider mb-2">Pengaturan Harga & Promosi Tiket</h3>' +
    '<div class="text-xs text-slate-300 mb-2">Harga Tiket Saat Ini: <strong class="text-emerald-400 text-sm">' + this.formatIDR(c.ticketPrice) + '</strong></div>' +
    '<div class="flex gap-2 mb-3">' +
    '<button data-ticket-delta="-25000" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">- Rp 25.000</button>' +
    '<button data-ticket-delta="25000" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">+ Rp 25.000</button>' +
    '<button data-ticket-delta="100000" class="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">+ Rp 100.000</button>' +
    '</div>' +
    '<div class="text-xs text-slate-300 mb-2">Terjual: <strong>' + c.ticketsSold + ' / ' + venue.capacity + '</strong> tiket (Hype: <strong>' + Math.round(c.hype) + '%</strong>)</div>' +
    '<div class="grid grid-cols-2 gap-2 mt-3">' +
    '<button data-promo-type="social" class="py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white">Kampanye Medsos (Rp 2 Jt)<br><span class="text-[10px] font-normal text-indigo-200">+10% Hype & Tarik Penonton</span></button>' +
    '<button data-promo-type="billboard" class="py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white">Billboard & Media (Rp 8 Jt)<br><span class="text-[10px] font-normal text-purple-200">+24% Hype & Lonjakan Tiket</span></button>' +
    '</div></div>' +

    '<div class="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">' +
    '<h3 class="text-xs font-bold text-emerald-300 uppercase tracking-wider mb-1">Website Ticketing Pribadi Agensi</h3>' +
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
    '<div><h3 class="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">Suntikan Modal Instan (QRIS)</h3><div class="space-y-2">';

  var self = this;
  packages.forEach(function (pkg, idx) {
    html += '<div class="p-3 rounded-xl bg-slate-900/85 border border-slate-800 flex justify-between items-center">' +
      '<div><div class="text-xs font-bold text-white">' + pkg.name + '</div>' +
      '<div class="text-xs text-emerald-400 font-bold">+' + self.formatIDR(pkg.reward) + ' Kas Game</div></div>' +
      '<button data-topup-idx="' + idx + '" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold">QRIS Rp ' + pkg.idr.toLocaleString('id-ID') + '</button>' +
      '</div>';
  });

  html += '<div id="qris-payment-box" class="hidden p-3 rounded-xl bg-sky-950/60 border border-sky-400/50 text-xs"></div></div>' +
    '<div><h3 class="text-xs font-bold text-sky-300 uppercase tracking-wider mb-2">Peringkat Promotor Global (Realtime)</h3>' +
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

  panel.querySelectorAll('[data-upgrade-office]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetTier = Number(this.getAttribute('data-upgrade-office'));
      var tierObj = (self.master.officeTiers || []).find(function (t) { return Number(t.tier) === targetTier; });
      var res = self.mgmt.upgradeOffice(self.state.mgmt, self.state, tierObj);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) {
        self.rebuild3DScene();
        self.switchViewMode('OFFICE', false);
        self.syncAndRefresh();
      }
    });
  });

  panel.querySelectorAll('[data-apply-theme]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var themeId = this.getAttribute('data-apply-theme');
      var res = self.mgmt.applyStudioTheme(self.state.mgmt, self.state, themeId);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) {
        self.rebuild3DScene();
        self.switchViewMode('OFFICE', false);
        self.syncAndRefresh();
      }
    });
  });

  panel.querySelectorAll('[data-buy-furniture]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var fId = this.getAttribute('data-buy-furniture');
      var maxSlots = Number(self.getCurrentOfficeTierObj().max_furniture_slots || 2);
      var res = self.mgmt.buyFurniture(self.state.mgmt, self.state, fId, maxSlots);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) {
        self.rebuild3DScene();
        self.switchViewMode('OFFICE', false);
        self.syncAndRefresh();
      }
    });
  });

  panel.querySelectorAll('[data-hire-staff]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      var candId = this.getAttribute('data-hire-staff');
      var cand = (self.master.staffCandidates || []).find(function (c) { return c.id === candId; });
      var maxStaff = Number(self.getCurrentOfficeTierObj().max_staff_capacity || 1);
      var res = self.mgmt.hireStaff(self.state.mgmt, self.state, cand, maxStaff);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) {
        if (self.db && self.db.hireAgencyStaff && self.agency) {
          self.db.hireAgencyStaff(self.agency.agency_slug, cand, self.state.mgmt.inGameDay).catch(function () {});
        }
        self.rebuild3DScene();
        self.switchViewMode('OFFICE', false);
        self.syncAndRefresh();
      }
    });
  });

  panel.querySelectorAll('[data-dismiss-staff]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var candId = this.getAttribute('data-dismiss-staff');
      var res = self.mgmt.dismissStaff(self.state.mgmt, candId);
      self.showToast(res.message, res.ok ? 'info' : 'error');
      if (res.ok) {
        if (self.db && self.db.dismissAgencyStaff && self.agency) {
          self.db.dismissAgencyStaff(self.agency.agency_slug, candId).catch(function () {});
        }
        self.rebuild3DScene();
        self.switchViewMode('OFFICE', false);
        self.syncAndRefresh();
      }
    });
  });

  panel.querySelectorAll('[data-accept-proposal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-accept-proposal');
      var prop = self.master.proposals.find(function (p) { return p.id === id; });
      if (!prop) return;
      self.state.activeProposal = prop;
      self.state.cash += Number(prop.down_payment);
      var prepDays = Number(prop.days_to_prepare);
      self.state.concert.daysRemaining = prepDays;
      self.state.mgmt.concertSchedule = {
        isPlanned: true,
        concertName: prop.event_name,
        venueId: self.state.concert.venueId,
        targetShowDay: self.state.mgmt.inGameDay + prepDays,
        daysRemaining: prepDays
      };
      self.mgmt.autoSwitchedH7 = false;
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
      var prodDiscount = Math.min(0.45, self.mgmt.getTotalBuff(self.state.mgmt, 'PRODUCTION_DISCOUNT'));
      var finalCost = Math.round(Number(eq.cost) * (1 - prodDiscount));
      if (self.state.cash < finalCost) {
        self.showToast('Kas tidak cukup untuk memasang ' + eq.name, 'error');
        return;
      }
      self.state.cash -= finalCost;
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

      var evalRes = self.mgmt.evaluateArtistNegotiation(self.state.mgmt, self.state, art, 1.0);
      if (!evalRes.accepted) {
        self.showToast('Negosiasi ditolak manajemen ' + art.name + ' (Peluang: ' + evalRes.successChance + '% • Ditangani: ' + evalRes.handledByStaff + ').', 'warning');
        self.syncAndRefresh();
        return;
      }

      var contract = self.mgmt.createArtistContract(self.state.mgmt, art, Number(art.fee), evalRes.dpPercentage);
      self.state.concert.lineupIds.push(art.id);
      self.state.concert.hype = Math.min(100, self.state.concert.hype + Math.round(art.popularity * 0.35));
      self.rebuild3DScene();
      self.showToast(
        'Deal! ' + art.name + ' sepakat (Ditangani: ' + evalRes.handledByStaff + '). Lunasi DP ' + self.formatIDR(contract.dpAmount) + ' dalam 3 hari!',
        'success'
      );
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-pay-dp]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ctrId = this.getAttribute('data-pay-dp');
      var res = self.mgmt.payArtistDP(self.state.mgmt, self.state, ctrId);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-fulfill-rider]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var parts = this.getAttribute('data-fulfill-rider').split('|');
      var res = self.mgmt.fulfillSingleRider(self.state.mgmt, self.state, parts[0], parts[1]);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) self.syncAndRefresh();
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
      self.showToast('Dana sponsor ' + sp.name + ' cair: +' + self.formatIDR(totalPayout), 'success');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-pitch-outbound]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-pitch-outbound');
      var sp = self.master.sponsors.find(function (item) { return item.id === id; });
      var res = self.mgmt.startOutboundSponsorPitch(self.state.mgmt, self.state, sp);
      self.showToast(res.message, res.ok ? 'info' : 'error');
      if (res.ok) self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-claim-outbound]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = this.getAttribute('data-claim-outbound');
      var res = self.mgmt.claimOutboundSponsor(self.state.mgmt, self.state, id);
      if (res.ok && self.state.concert.sponsorIds.indexOf(id) === -1) {
        self.state.concert.sponsorIds.push(id);
      }
      self.showToast(res.message, res.ok ? 'success' : 'warning');
      self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-mgmt-loan]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var amt = Number(this.getAttribute('data-mgmt-loan'));
      var res = self.mgmt.takeBankLoan(self.state.mgmt, self.state, amt);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-mgmt-repay]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var res = self.mgmt.repayBankLoan(self.state.mgmt, self.state, self.state.mgmt.bankLoanBalance);
      self.showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) self.syncAndRefresh();
    });
  });

  panel.querySelectorAll('[data-schedule-concert]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var days = Number(this.getAttribute('data-schedule-concert') || 14);
      self.state.concert.daysRemaining = days;
      self.state.mgmt.concertSchedule = {
        isPlanned: true,
        concertName: 'Konser Mandiri ' + self.agency.agency_name,
        venueId: self.state.concert.venueId,
        targetShowDay: self.state.mgmt.inGameDay + days,
        daysRemaining: days
      };
      self.mgmt.autoSwitchedH7 = false;
      self.showToast('Konser resmi dijadwalkan untuk ' + days + ' hari ke depan!', 'success');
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
      self.showToast('Website ticketing ' + self.agency.portal_domain + ' naik ke Level ' + self.state.portalLevel + '!', 'success');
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

  var ticketBuff = 1 + this.mgmt.getTotalBuff(this.state.mgmt, 'TICKET_SALES');
  var rawSales = Math.round((totalPop * 6 + this.state.concert.hype * 8) * priceRatio * ticketBuff * (demandBoost || 1.0));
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

StageCraftApp.prototype._onInGameDayAdvanced = function (day) {
  this.state.day = day;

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
    this.showToast('Hari ke-' + day + ': Terjual ' + sold + ' tiket baru!', 'info');
  }

  if (this.state.activeProposal && this.state.concert.daysRemaining > 0) {
    this.state.concert.daysRemaining -= 1;
  }

  this.syncAndRefresh(true);
};

StageCraftApp.prototype.advanceDay = function () {
  this.state.mgmt.dayProgress = 0.0;
  this.mgmt._processNewDay(this.state.mgmt, this.state);
};

StageCraftApp.prototype._handleBankruptcyGameOver = function () {
  this.mgmt.setTimeScale(0);
  var modal = document.getElementById('bankruptcy-modal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } else {
    this.showToast('BANGKRUT! Kas agensi minus 3x berturut-turut saat tagihan bulanan.', 'error');
  }
};

StageCraftApp.prototype.startLiveConcert = function () {
  if (this.state.concert.lineupIds.length === 0) {
    this.showToast('Kontrak minimal 1 artis terlebih dahulu!', 'error');
    return;
  }

  this.switchViewMode('VENUE', false);

  var modal = document.getElementById('live-concert-modal');
  if (modal) modal.classList.remove('hidden');

  this.venueBuilder.isLiveMode = true;
  this.production.isLiveMode = true;
  this.charBuilder.isLiveMode = true;
  this.sceneManager.setCameraPreset('stage');
  this.venueBuilder.triggerPyro();

  var showQualityBuff = Math.round(this.mgmt.getTotalBuff(this.state.mgmt, 'SHOW_QUALITY') * 100);
  var unfulfilledRidersCount = 0;
  (this.state.mgmt.contracts || []).forEach(function (ctr) {
    if (ctr.status === 'ACTIVE' && Array.isArray(ctr.riders)) {
      ctr.riders.forEach(function (r) {
        if (!r.fulfilled) unfulfilledRidersCount += 1;
      });
    }
  });

  var ridersPenalty = unfulfilledRidersCount * 6;
  if (ridersPenalty > 0) {
    this.showToast('Terdapat ' + unfulfilledRidersCount + ' item riders artis belum dipenuhi (-' + ridersPenalty + '% euforia)!', 'warning');
  }

  var progress = 0;
  var euphoria = Math.max(25, Math.min(98, 55 + Math.round(this.state.concert.hype * 0.35) + showQualityBuff - ridersPenalty));
  var self = this;

  var incidents = this.master.events.filter(function (e) { return e.event_scope === 'LIVE_INCIDENT'; });
  var incidentReduceChance = Math.min(0.85, this.mgmt.getTotalBuff(this.state.mgmt, 'INCIDENT_REDUCE'));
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

    if (progress === 50 && !incidentShown && incidents.length > 0 && Math.random() > incidentReduceChance) {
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
  var self = this;
  this.venueBuilder.isLiveMode = false;
  this.production.isLiveMode = false;
  this.charBuilder.isLiveMode = false;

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
      this.showToast('Tender "' + p.event_name + '" Sukses! Pelunasan +' + self.formatIDR(remainingPay), 'success');
    } else {
      this.showToast('Target tiket tender belum tercapai, pelunasan akhir dibatalkan klien.', 'warning');
    }
    this.state.activeProposal = null;
  }

  this.state.mgmt.contracts = [];
  this.state.mgmt.concertSchedule = { isPlanned: false, concertName: '', venueId: null, targetShowDay: null, daysRemaining: null };
  this.mgmt.autoSwitchedH7 = false;

  this.state.concert.lineupIds = [];
  this.state.concert.sponsorIds = [];
  this.state.concert.ticketsSold = 0;
  this.state.concert.hype = 15;

  this.rebuild3DScene();
  this.switchViewMode('OFFICE', false);
  this.showToast('Konser Selesai! Euforia ' + finalEuphoria + '% • Reputasi: ' + (totalRepGain >= 0 ? '+' : '') + totalRepGain.toFixed(2) + ' ★', 'success');
  this.syncAndRefresh();
};

var stageCraftApp = new StageCraftApp();
window.stageCraftApp = stageCraftApp;

export { StageCraftApp, stageCraftApp };
