export const STUDIO_THEMES = {
  modern_dark: {
    id: 'modern_dark',
    name: 'Modern Glass Dark',
    floor: 0x1e293b,
    wall: 0x0f172a,
    accent: 0x38bdf8
  },
  executive_warm: {
    id: 'executive_warm',
    name: 'Executive Warm Wood',
    floor: 0x292524,
    wall: 0x1c1917,
    accent: 0xf59e0b
  },
  cyber_studio: {
    id: 'cyber_studio',
    name: 'Cyber Neon Studio',
    floor: 0x17192b,
    wall: 0x0d0f1e,
    accent: 0x818cf8
  }
};

export const FURNITURE_CATALOG = [
  {
    id: 'furn_espresso_bar',
    name: 'Espresso & Lounge Corner',
    cost: 4500000,
    buffType: 'TICKET_SALES',
    buffValue: 0.08,
    desc: '+8% kecepatan penjualan tiket harian berkat energi tim & tamu.'
  },
  {
    id: 'furn_led_war_room',
    name: 'Live Hype War-Room Wall',
    cost: 9500000,
    buffType: 'SHOW_QUALITY',
    buffValue: 0.12,
    desc: '+12% euforia konser saat pertunjukan berlangsung.'
  },
  {
    id: 'furn_acoustic_booth',
    name: 'Acoustic Pre-Show Booth',
    cost: 16000000,
    buffType: 'PRODUCTION_DISCOUNT',
    buffValue: 0.10,
    desc: 'Diskon 10% biaya peralatan produksi panggung & sound.'
  },
  {
    id: 'furn_vip_exec_suite',
    name: 'Executive VIP Negotiation Suite',
    cost: 28000000,
    buffType: 'NEGOTIATION_BOOST',
    buffValue: 0.15,
    desc: '+15% peluang deal saat negosiasi kontrak artis & sponsor.'
  }
];

export class ManagementEngine {
  constructor(hooks = {}) {
    this.hooks = hooks || {};
    this.timeScale = 1;
    this.autoSwitchedH7 = false;
  }

  setTimeScale(scale) {
    const allowed = [0, 1, 3, 8];
    const num = Number(scale);
    this.timeScale = allowed.includes(num) ? num : 1;
  }

  getClockString(progress = 0) {
    const clamped = Math.max(0, Math.min(0.9999, Number(progress) || 0));
    const totalMinutes = Math.floor(clamped * 24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return hh + ':' + mm;
  }

  getTimePhase(progress = 0) {
    const hour = Math.floor((Math.max(0, Math.min(0.9999, Number(progress) || 0)) * 24));
    if (hour >= 5 && hour < 11) return 'PAGI';
    if (hour >= 11 && hour < 16) return 'SIANG';
    if (hour >= 16 && hour < 19) return 'SORE';
    return 'MALAM';
  }

  createInitialMgmtState(seed = {}) {
    const inGameDay = Math.max(1, Number(seed.in_game_day) || 1);
    return {
      inGameDay,
      dayProgress: Math.max(0, Math.min(0.999, Number(seed.day_progress) || 0)),
      officeTier: Math.max(1, Number(seed.office_tier) || 1),
      officeTheme: seed.office_theme || 'modern_dark',
      furnitureLayout: Array.isArray(seed.furniture_layout) ? seed.furniture_layout : [],
      hiredStaff: Array.isArray(seed.hiredStaff) ? seed.hiredStaff : [],
      bankLoanBalance: Math.max(0, Number(seed.bank_loan_balance) || 0),
      consecutiveDeficits: Math.max(0, Number(seed.consecutive_deficits) || 0),
      lastBillingDay: Math.max(0, Number(seed.last_billing_day) || 0),
      contracts: [],
      artistHistory: {},
      activeSponsorSearches: [],
      concertSchedule: {
        isPlanned: false,
        concertName: '',
        venueId: null,
        targetShowDay: null,
        daysRemaining: null
      }
    };
  }

  getTotalBuff(mgmt, buffType) {
    let total = 0;
    if (!mgmt) return total;

    const layout = Array.isArray(mgmt.furnitureLayout) ? mgmt.furnitureLayout : [];
    layout.forEach((slot) => {
      const item = FURNITURE_CATALOG.find((f) => f.id === slot.furnitureId);
      if (item && item.buffType === buffType) {
        total += Number(item.buffValue) || 0;
      }
    });

    const staff = Array.isArray(mgmt.hiredStaff) ? mgmt.hiredStaff : [];
    staff.forEach((st) => {
      const role = String(st.roleCode || st.role_code || '').toUpperCase();
      const skill = Math.max(1, Number(st.skillLevel || st.skill_level) || 1);
      if (buffType === 'TICKET_SALES' && (role === 'MARKETING' || role === 'PR')) {
        total += 0.05 * skill;
      } else if (buffType === 'PRODUCTION_DISCOUNT' && (role === 'PRODUCTION' || role === 'LOGISTICS')) {
        total += 0.04 * skill;
      } else if (buffType === 'NEGOTIATION_BOOST' && (role === 'TALENT_MANAGER' || role === 'ARTIST_LIAISON')) {
        total += 0.05 * skill;
      } else if (buffType === 'SHOW_QUALITY' && (role === 'PRODUCTION' || role === 'STAGE_DIRECTOR')) {
        total += 0.05 * skill;
      } else if (buffType === 'INCIDENT_REDUCE' && (role === 'PRODUCTION' || role === 'SECURITY')) {
        total += 0.08 * skill;
      }
    });

    return total;
  }

  update(dt, mgmt, gameState) {
    if (!mgmt || !gameState) return;
    if (!this.timeScale || this.timeScale <= 0) return;

    const delta = Math.max(0, Number(dt) || 0);
    // 1 hari penuh = 120 detik pada 1x speed
    const dayDurationSec = 120;
    mgmt.dayProgress = (Number(mgmt.dayProgress) || 0) + (delta * this.timeScale) / dayDurationSec;

    if (typeof this.hooks.onTimeTick === 'function') {
      this.hooks.onTimeTick(
        mgmt.inGameDay,
        mgmt.dayProgress,
        this.getClockString(mgmt.dayProgress),
        this.getTimePhase(mgmt.dayProgress)
      );
    }

    if (mgmt.dayProgress >= 1.0) {
      mgmt.dayProgress -= 1.0;
      this._processNewDay(mgmt, gameState);
    }
  }

  _processNewDay(mgmt, gameState) {
    mgmt.inGameDay = (Number(mgmt.inGameDay) || 1) + 1;
    gameState.day = mgmt.inGameDay;

    // Update jadwal konser & auto-switch saat H-7
    if (mgmt.concertSchedule && mgmt.concertSchedule.isPlanned && typeof mgmt.concertSchedule.targetShowDay === 'number') {
      const rem = Math.max(0, mgmt.concertSchedule.targetShowDay - mgmt.inGameDay);
      mgmt.concertSchedule.daysRemaining = rem;
      if (gameState.concert) {
        gameState.concert.daysRemaining = rem;
      }
      if (rem <= 7 && !this.autoSwitchedH7) {
        this.autoSwitchedH7 = true;
        if (typeof this.hooks.onAutoSwitchToVenue === 'function') {
          this.hooks.onAutoSwitchToVenue(mgmt.inGameDay, rem);
        }
      }
    }

    // Update status pitching sponsor outbound
    if (Array.isArray(mgmt.activeSponsorSearches)) {
      mgmt.activeSponsorSearches.forEach((s) => {
        if (!s.readyToClaim && mgmt.inGameDay >= Number(s.finishDay || 0)) {
          s.readyToClaim = true;
        }
      });
    }

    // Cek jatuh tempo DP kontrak artis
    if (Array.isArray(mgmt.contracts)) {
      mgmt.contracts.forEach((ctr) => {
        if (ctr.status === 'PENDING_DP' && !ctr.dpPaid && mgmt.inGameDay > Number(ctr.dpDeadlineDay || 0)) {
          ctr.status = 'DEFAULTED_DP';
          if (gameState.concert && Array.isArray(gameState.concert.lineupIds)) {
            const idx = gameState.concert.lineupIds.indexOf(ctr.artistId);
            if (idx !== -1) gameState.concert.lineupIds.splice(idx, 1);
          }
          if (!mgmt.artistHistory[ctr.artistId]) {
            mgmt.artistHistory[ctr.artistId] = { defaultCount: 0, hesitationLevel: 0 };
          }
          mgmt.artistHistory[ctr.artistId].defaultCount += 1;
          mgmt.artistHistory[ctr.artistId].hesitationLevel += 1;
          gameState.reputation = Math.max(1.0, (Number(gameState.reputation) || 1.0) - 0.15);
        }
      });
    }

    // Tagihan bulanan setiap 30 hari
    const daysSinceBill = mgmt.inGameDay - (Number(mgmt.lastBillingDay) || 0);
    if (daysSinceBill >= 30) {
      mgmt.lastBillingDay = mgmt.inGameDay;
      const rentMap = { 1: 2000000, 2: 5000000, 3: 12000000, 4: 25000000 };
      const rent = rentMap[mgmt.officeTier] || 2000000;
      const staffSalaries = (mgmt.hiredStaff || []).reduce(
        (sum, st) => sum + (Number(st.monthlySalary || st.monthly_salary) || 0),
        0
      );
      const loanBalance = Number(mgmt.bankLoanBalance) || 0;
      const loanInterest = loanBalance > 0 ? Math.round(loanBalance * 0.05) : 0;
      const totalBill = rent + staffSalaries + loanInterest;

      gameState.cash = (Number(gameState.cash) || 0) - totalBill;
      if (gameState.cash < 0) {
        mgmt.consecutiveDeficits = (Number(mgmt.consecutiveDeficits) || 0) + 1;
      } else {
        mgmt.consecutiveDeficits = 0;
      }

      if (typeof this.hooks.onMonthBilling === 'function') {
        this.hooks.onMonthBilling({
          rent,
          staffSalaries,
          loanInterest,
          totalBill,
          cashAfter: gameState.cash,
          consecutiveDeficits: mgmt.consecutiveDeficits
        });
      }

      if (mgmt.consecutiveDeficits >= 3 && typeof this.hooks.onBankruptcy === 'function') {
        this.hooks.onBankruptcy();
      }
    }

    if (typeof this.hooks.onDayAdvanced === 'function') {
      this.hooks.onDayAdvanced(mgmt.inGameDay);
    }
  }

  upgradeOffice(mgmt, gameState, tierObj) {
    if (!tierObj) return { ok: false, message: 'Data tier kantor tidak ditemukan.' };
    const targetTier = Number(tierObj.tier);
    if (targetTier <= mgmt.officeTier) {
      return { ok: false, message: 'Kantor sudah berada pada tier ini atau lebih tinggi.' };
    }
    if (Number(gameState.reputation) < Number(tierObj.min_reputation || 1)) {
      return { ok: false, message: 'Reputasi belum mencukupi untuk upgrade ke ' + tierObj.name };
    }
    const cost = Number(tierObj.upgrade_cost) || 0;
    if (Number(gameState.cash) < cost) {
      return { ok: false, message: 'Kas agensi tidak cukup untuk upgrade kantor.' };
    }
    gameState.cash -= cost;
    mgmt.officeTier = targetTier;
    return { ok: true, message: 'Markas berhasil ditingkatkan ke ' + tierObj.name + '!' };
  }

  applyStudioTheme(mgmt, gameState, themeId) {
    const theme = STUDIO_THEMES[themeId];
    if (!theme) return { ok: false, message: 'Tema studio tidak valid.' };
    const fee = 15000000;
    if (mgmt.officeTheme === theme.id) {
      return { ok: false, message: 'Tema ' + theme.name + ' sudah aktif.' };
    }
    if (Number(gameState.cash) < fee) {
      return { ok: false, message: 'Kas tidak cukup untuk mengganti tema studio.' };
    }
    gameState.cash -= fee;
    mgmt.officeTheme = theme.id;
    return { ok: true, message: 'Tema studio diperbarui ke ' + theme.name + '.' };
  }

  buyFurniture(mgmt, gameState, furnitureId, maxSlots = 2) {
    const item = FURNITURE_CATALOG.find((f) => f.id === furnitureId);
    if (!item) return { ok: false, message: 'Furnitur tidak ditemukan.' };
    mgmt.furnitureLayout = Array.isArray(mgmt.furnitureLayout) ? mgmt.furnitureLayout : [];
    if (mgmt.furnitureLayout.some((s) => s.furnitureId === item.id)) {
      return { ok: false, message: item.name + ' sudah terpasang.' };
    }
    if (mgmt.furnitureLayout.length >= maxSlots) {
      return { ok: false, message: 'Slot furnitur kantor sudah penuh (' + maxSlots + ' slot).' };
    }
    if (Number(gameState.cash) < Number(item.cost)) {
      return { ok: false, message: 'Kas tidak cukup untuk membeli ' + item.name + '.' };
    }
    gameState.cash -= Number(item.cost);
    mgmt.furnitureLayout.push({ furnitureId: item.id, placedDay: mgmt.inGameDay });
    return { ok: true, message: item.name + ' berhasil dipasang di kantor!' };
  }

  hireStaff(mgmt, gameState, candidate, maxStaff = 1) {
    if (!candidate) return { ok: false, message: 'Data kandidat kru tidak ditemukan.' };
    mgmt.hiredStaff = Array.isArray(mgmt.hiredStaff) ? mgmt.hiredStaff : [];
    if (mgmt.hiredStaff.some((s) => s.candidateId === candidate.id)) {
      return { ok: false, message: candidate.name + ' sudah bergabung di tim.' };
    }
    if (mgmt.hiredStaff.length >= maxStaff) {
      return { ok: false, message: 'Kapasitas kru di kantor tier ini sudah penuh (' + maxStaff + ' kru).' };
    }
    const fee = Number(candidate.hiring_fee) || 0;
    if (Number(gameState.cash) < fee) {
      return { ok: false, message: 'Kas tidak cukup untuk biaya rekrut ' + candidate.name + '.' };
    }
    gameState.cash -= fee;
    mgmt.hiredStaff.push({
      candidateId: candidate.id,
      name: candidate.name,
      roleTitle: candidate.role_title,
      roleCode: candidate.role_code,
      skillLevel: Number(candidate.skill_level) || 1,
      monthlySalary: Number(candidate.monthly_salary) || 0,
      hiredDay: mgmt.inGameDay
    });
    return { ok: true, message: candidate.name + ' resmi direkrut sebagai ' + candidate.role_title + '!' };
  }

  dismissStaff(mgmt, candidateId) {
    mgmt.hiredStaff = Array.isArray(mgmt.hiredStaff) ? mgmt.hiredStaff : [];
    const idx = mgmt.hiredStaff.findIndex((s) => s.candidateId === candidateId);
    if (idx === -1) return { ok: false, message: 'Kru tidak ditemukan dalam daftar aktif.' };
    const removed = mgmt.hiredStaff.splice(idx, 1)[0];
    return { ok: true, message: removed.name + ' dilepas dari kontrak tim.' };
  }

  evaluateArtistNegotiation(mgmt, gameState, artist, offerMultiplier = 1.0) {
    const rep = Number(gameState.reputation) || 1.0;
    const minRep = Number(artist.min_reputation) || 1.0;
    const hist = (mgmt && mgmt.artistHistory && mgmt.artistHistory[artist.id]) || { defaultCount: 0, hesitationLevel: 0 };
    const negBuff = this.getTotalBuff(mgmt, 'NEGOTIATION_BOOST');

    let chance = 0.65 + (rep - minRep) * 0.12 + (Number(offerMultiplier) - 1.0) * 0.4 + negBuff - hist.hesitationLevel * 0.2;
    chance = Math.max(0.15, Math.min(0.96, chance));

    const staffMember = (mgmt && Array.isArray(mgmt.hiredStaff) ? mgmt.hiredStaff : []).find(
      (s) => String(s.roleCode || '').toUpperCase().includes('TALENT') || String(s.roleCode || '').toUpperCase().includes('ARTIST')
    );
    const handledByStaff = staffMember ? staffMember.name + ' (' + staffMember.roleTitle + ')' : 'CEO Langsung';

    const accepted = Math.random() <= chance;
    const dpPercentage = hist.hesitationLevel > 0 ? 0.5 : 0.3;

    return {
      accepted,
      successChance: Math.round(chance * 100),
      dpPercentage,
      handledByStaff
    };
  }

  createArtistContract(mgmt, artist, totalFee, dpPercentage = 0.3) {
    mgmt.contracts = Array.isArray(mgmt.contracts) ? mgmt.contracts : [];
    const feeNum = Number(totalFee) || Number(artist.fee) || 10000000;
    const dpAmount = Math.round(feeNum * dpPercentage);

    const contract = {
      contractId: 'ctr_' + artist.id + '_' + Date.now(),
      artistId: artist.id,
      artistName: artist.name,
      totalFee: feeNum,
      dpPercentage,
      dpAmount,
      dpPaid: false,
      dpDeadlineDay: (Number(mgmt.inGameDay) || 1) + 3,
      status: 'PENDING_DP',
      riders: [
        {
          id: 'rider_backstage_' + artist.id,
          label: 'Backstage Hospitality & Lounge ' + artist.name,
          cost: Math.round(feeNum * 0.08),
          fulfilled: false
        },
        {
          id: 'rider_tech_' + artist.id,
          label: 'Technical Monitor & Soundcheck Crew',
          cost: Math.round(feeNum * 0.06),
          fulfilled: false
        }
      ]
    };

    mgmt.contracts.push(contract);
    return contract;
  }

  payArtistDP(mgmt, gameState, contractId) {
    const ctr = (mgmt.contracts || []).find((c) => c.contractId === contractId);
    if (!ctr) return { ok: false, message: 'Kontrak artis tidak ditemukan.' };
    if (ctr.dpPaid) return { ok: false, message: 'DP kontrak sudah dibayarkan.' };
    if (Number(gameState.cash) < Number(ctr.dpAmount)) {
      return { ok: false, message: 'Kas tidak cukup untuk membayar DP ' + ctr.artistName + '.' };
    }
    gameState.cash -= Number(ctr.dpAmount);
    ctr.dpPaid = true;
    ctr.status = 'ACTIVE';
    return { ok: true, message: 'DP kontrak ' + ctr.artistName + ' berhasil dibayarkan! Kontrak aktif.' };
  }

  fulfillSingleRider(mgmt, gameState, contractId, riderId) {
    const ctr = (mgmt.contracts || []).find((c) => c.contractId === contractId);
    if (!ctr || !Array.isArray(ctr.riders)) return { ok: false, message: 'Data riders tidak ditemukan.' };
    const rider = ctr.riders.find((r) => r.id === riderId);
    if (!rider) return { ok: false, message: 'Item riders tidak ditemukan.' };
    if (rider.fulfilled) return { ok: false, message: 'Riders ini sudah terpenuhi.' };
    if (Number(gameState.cash) < Number(rider.cost)) {
      return { ok: false, message: 'Kas tidak cukup untuk memenuhi riders ini.' };
    }
    gameState.cash -= Number(rider.cost);
    rider.fulfilled = true;
    return { ok: true, message: 'Riders "' + rider.label + '" terpenuhi!' };
  }

  startOutboundSponsorPitch(mgmt, gameState, sponsor) {
    if (!sponsor) return { ok: false, message: 'Data sponsor tidak ditemukan.' };
    mgmt.activeSponsorSearches = Array.isArray(mgmt.activeSponsorSearches) ? mgmt.activeSponsorSearches : [];
    if (mgmt.activeSponsorSearches.some((s) => s.sponsorId === sponsor.id)) {
      return { ok: false, message: 'Pitching untuk ' + sponsor.name + ' sedang berjalan.' };
    }
    const cost = Number(sponsor.search_cost) || 5000000;
    const days = Number(sponsor.search_days) || 3;
    if (Number(gameState.cash) < cost) {
      return { ok: false, message: 'Kas tidak cukup untuk biaya pitching sponsor.' };
    }
    gameState.cash -= cost;
    const negBuff = this.getTotalBuff(mgmt, 'NEGOTIATION_BOOST');
    const chance = Math.max(0.25, Math.min(0.95, 0.58 + negBuff));

    mgmt.activeSponsorSearches.push({
      sponsorId: sponsor.id,
      sponsorName: sponsor.name,
      payout: Number(sponsor.payout) || 0,
      startDay: mgmt.inGameDay,
      finishDay: mgmt.inGameDay + days,
      successChance: chance,
      readyToClaim: days <= 0
    });

    return { ok: true, message: 'Proposal pitching ke ' + sponsor.name + ' dikirim (' + days + ' hari).' };
  }

  claimOutboundSponsor(mgmt, gameState, sponsorId) {
    mgmt.activeSponsorSearches = Array.isArray(mgmt.activeSponsorSearches) ? mgmt.activeSponsorSearches : [];
    const idx = mgmt.activeSponsorSearches.findIndex((s) => s.sponsorId === sponsorId);
    if (idx === -1) return { ok: false, message: 'Data pitching sponsor tidak ditemukan.' };

    const item = mgmt.activeSponsorSearches[idx];
    if (!item.readyToClaim && mgmt.inGameDay < Number(item.finishDay)) {
      return { ok: false, message: 'Proses pitching masih berlangsung.' };
    }

    mgmt.activeSponsorSearches.splice(idx, 1);
    const won = Math.random() <= Number(item.successChance || 0.6);
    if (!won) {
      return { ok: false, message: 'Pitching ke ' + item.sponsorName + ' belum berhasil kali ini.' };
    }

    const payout = Number(item.payout) || 0;
    gameState.cash += payout;
    return { ok: true, message: 'Pitching ' + item.sponsorName + ' berhasil! Dana cair +' + payout.toLocaleString('id-ID') };
  }

  takeBankLoan(mgmt, gameState, amount) {
    const amt = Number(amount) || 0;
    if (amt <= 0) return { ok: false, message: 'Nominal pinjaman tidak valid.' };
    const maxLoan = (Number(mgmt.officeTier) || 1) * 150000000;
    const curDebt = Number(mgmt.bankLoanBalance) || 0;
    if (curDebt + amt > maxLoan) {
      return { ok: false, message: 'Melebihi batas limit kredit kantor saat ini.' };
    }
    mgmt.bankLoanBalance = curDebt + amt;
    gameState.cash = (Number(gameState.cash) || 0) + amt;
    return { ok: true, message: 'Pinjaman bank Rp ' + amt.toLocaleString('id-ID') + ' cair ke kas agensi.' };
  }

  repayBankLoan(mgmt, gameState, amount) {
    const curDebt = Number(mgmt.bankLoanBalance) || 0;
    if (curDebt <= 0) return { ok: false, message: 'Tidak ada hutang bank aktif.' };
    const payAmt = Math.min(curDebt, Number(amount) || curDebt, Number(gameState.cash) || 0);
    if (payAmt <= 0) return { ok: false, message: 'Kas tidak cukup untuk mencicil pinjaman.' };
    gameState.cash -= payAmt;
    mgmt.bankLoanBalance = curDebt - payAmt;
    return { ok: true, message: 'Pembayaran pinjaman Rp ' + payAmt.toLocaleString('id-ID') + ' berhasil.' };
  }
}
