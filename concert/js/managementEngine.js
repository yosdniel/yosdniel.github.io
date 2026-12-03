export const STUDIO_THEMES = {
  modern_dark: {
    id: 'modern_dark',
    name: 'Modern Dark Studio',
    wallColor: 0x111827,
    floorColor: 0x090d16,
    accentColor: 0x38bdf8,
    description: 'Estetika gelap elegan dengan pencahayaan aksen biru neon.'
  },
  neon_cyber: {
    id: 'neon_cyber',
    name: 'Neon Stage Lab',
    wallColor: 0x0f0a1f,
    floorColor: 0x070510,
    accentColor: 0xf43f5e,
    description: 'Nuansa festival & produksi panggung dengan aksen magenta/rose.'
  },
  exec_wood: {
    id: 'exec_wood',
    name: 'Executive Warm Lounge',
    wallColor: 0x1c1917,
    floorColor: 0x120f0d,
    accentColor: 0xf59e0b,
    description: 'Suasana eksklusif hangat untuk negosiasi artis & sponsor VIP.'
  }
};

export const FURNITURE_CATALOG = [
  {
    id: 'furn_coffee_bar',
    name: 'Specialty Coffee & Pantry Bar',
    cost: 4500000,
    buffType: 'DAILY_MORALE',
    buffValue: 0.05,
    desc: 'Menjaga stamina & moral kru kantor (+5% efisiensi operasional harian).'
  },
  {
    id: 'furn_media_wall',
    name: 'Media & Hype Wall 4K',
    cost: 9000000,
    buffType: 'HYPE_GAIN',
    buffValue: 0.15,
    desc: 'Memantau tren sosial media secara real-time (+15% perolehan Hype).'
  },
  {
    id: 'furn_negotiation_desk',
    name: 'Executive Deal Desk',
    cost: 12000000,
    buffType: 'NEGOTIATION_CHANCE',
    buffValue: 0.12,
    desc: 'Meja rapat privat untuk meningkatkan peluang deal kontrak artis (+12%).'
  },
  {
    id: 'furn_vip_lounge',
    name: 'VIP Sponsor & Artist Lounge',
    cost: 18000000,
    buffType: 'SPONSOR_BONUS',
    buffValue: 0.10,
    desc: 'Ruang tunggu eksklusif untuk tamu VIP (+10% nilai kontrak sponsor).'
  },
  {
    id: 'furn_ticketing_server',
    name: 'Ticketing Edge Server Rack',
    cost: 22000000,
    buffType: 'TICKET_SALES',
    buffValue: 0.12,
    desc: 'Infrastruktur antrean tiket anti-down (+12% konversi penjualan tiket).'
  },
  {
    id: 'furn_stage_sim_rig',
    name: '3D Stage & Acoustics Rig',
    cost: 28000000,
    buffType: 'SHOW_QUALITY',
    buffValue: 0.12,
    desc: 'Simulasi tata suara & panggung sebelum hari-H (+12% euforia konser).'
  }
];

export function ManagementEngine(options = {}) {
  this.onTimeTick = options.onTimeTick || null;
  this.onDayAdvanced = options.onDayAdvanced || null;
  this.onMonthBilling = options.onMonthBilling || null;
  this.onBankruptcy = options.onBankruptcy || null;
  this.onAutoSwitchToVenue = options.onAutoSwitchToVenue || null;

  this.timeScale = 1;
  this.dayDurationSeconds = 90;
  this._accumulatedSeconds = 0;
  this.autoSwitchedH7 = false;
}

ManagementEngine.prototype.createInitialMgmtState = function (agencyRow = {}) {
  return {
    inGameDay: Number(agencyRow.in_game_day) || 1,
    dayProgress: Number(agencyRow.day_progress) || 0,
    officeTier: Number(agencyRow.office_tier) || 1,
    officeTheme: agencyRow.office_theme || 'modern_dark',
    furnitureLayout: Array.isArray(agencyRow.furniture_layout) ? agencyRow.furniture_layout : [],
    hiredStaff: [],
    contracts: [],
    artistHistory: {},
    activeSponsorSearches: [],
    bankLoanBalance: Number(agencyRow.bank_loan_balance) || 0,
    consecutiveDeficits: Number(agencyRow.consecutive_deficits) || 0,
    lastBillingDay: Number(agencyRow.last_billing_day) || 0,
    concertSchedule: {
      isPlanned: false,
      concertName: '',
      venueId: null,
      targetShowDay: null,
      daysRemaining: null
    }
  };
};

ManagementEngine.prototype.setTimeScale = function (scale) {
  const num = Number(scale);
  this.timeScale = Number.isFinite(num) && num >= 0 ? num : 1;
};

// Pembagian fase waktu WIB akurat:
// PAGI: 05:00 - 10:59 | SIANG: 11:00 - 14:59 | SORE: 15:00 - 17:59 | MALAM: 18:00 - 04:59
ManagementEngine.prototype.getTimePhase = function (progress) {
  const p = Number(progress) || 0;
  const totalMinutes = Math.floor((((p * 24) + 8) % 24 + 24) % 24 * 60);
  const hour = Math.floor(totalMinutes / 60);
  if (hour >= 5 && hour < 11) return 'PAGI';
  if (hour >= 11 && hour < 15) return 'SIANG';
  if (hour >= 15 && hour < 18) return 'SORE';
  return 'MALAM';
};

ManagementEngine.prototype.getClockString = function (progress) {
  const p = Number(progress) || 0;
  const totalMinutes = Math.floor((((p * 24) + 8) % 24 + 24) % 24 * 60);
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mins = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${mins}`;
};

ManagementEngine.prototype.update = function (dt, mgmtState, gameState) {
  if (!mgmtState || !gameState) return;
  if (this.timeScale <= 0) return;

  this._accumulatedSeconds += dt * this.timeScale;
  const deltaProgress = (dt * this.timeScale) / this.dayDurationSeconds;
  mgmtState.dayProgress = (Number(mgmtState.dayProgress) || 0) + deltaProgress;

  if (this._accumulatedSeconds >= 0.4) {
    this._accumulatedSeconds = 0;
    if (typeof this.onTimeTick === 'function') {
      this.onTimeTick(
        mgmtState.inGameDay,
        mgmtState.dayProgress,
        this.getClockString(mgmtState.dayProgress),
        this.getTimePhase(mgmtState.dayProgress)
      );
    }
  }

  while (mgmtState.dayProgress >= 1.0) {
    mgmtState.dayProgress -= 1.0;
    this._processNewDay(mgmtState, gameState);
  }
};

ManagementEngine.prototype._processNewDay = function (mgmtState, gameState) {
  mgmtState.inGameDay = (Number(mgmtState.inGameDay) || 1) + 1;
  const currentDay = mgmtState.inGameDay;

  (mgmtState.activeSponsorSearches || []).forEach((s) => {
    if (!s.readyToClaim && currentDay >= Number(s.finishDay)) {
      s.readyToClaim = true;
    }
  });

  (mgmtState.contracts || []).forEach((ctr) => {
    if (ctr.status === 'PENDING_DP') {
      const daysLeft = Number(ctr.dpDeadlineDay) - currentDay;
      if (daysLeft < 0) {
        ctr.status = 'CANCELLED_DP_TIMEOUT';
        if (gameState.concert && Array.isArray(gameState.concert.lineupIds)) {
          gameState.concert.lineupIds = gameState.concert.lineupIds.filter((id) => id !== ctr.artistId);
        }
        const artId = ctr.artistId;
        if (!mgmtState.artistHistory[artId]) {
          mgmtState.artistHistory[artId] = { defaultCount: 0, hesitationLevel: 0 };
        }
        mgmtState.artistHistory[artId].defaultCount += 1;
        mgmtState.artistHistory[artId].hesitationLevel = Math.min(3, mgmtState.artistHistory[artId].hesitationLevel + 1);
      }
    }
  });

  if (mgmtState.concertSchedule && mgmtState.concertSchedule.isPlanned) {
    const rem = Number(mgmtState.concertSchedule.targetShowDay) - currentDay;
    mgmtState.concertSchedule.daysRemaining = Math.max(0, rem);
    if (gameState.concert) {
      gameState.concert.daysRemaining = Math.max(0, rem);
    }

    if (rem <= 7 && !this.autoSwitchedH7) {
      this.autoSwitchedH7 = true;
      if (typeof this.onAutoSwitchToVenue === 'function') {
        this.onAutoSwitchToVenue(currentDay, Math.max(0, rem));
      }
    }
  }

  if (currentDay - (Number(mgmtState.lastBillingDay) || 0) >= 30) {
    mgmtState.lastBillingDay = currentDay;
    this._processMonthlyBilling(mgmtState, gameState);
  }

  if (typeof this.onDayAdvanced === 'function') {
    this.onDayAdvanced(currentDay, mgmtState);
  }
};

ManagementEngine.prototype._processMonthlyBilling = function (mgmtState, gameState) {
  const tierRentMap = { 1: 1500000, 2: 4500000, 3: 12000000, 4: 25000000 };
  const rent = tierRentMap[Number(mgmtState.officeTier) || 1] || 1500000;

  const staffSalaries = (mgmtState.hiredStaff || []).reduce(
    (sum, s) => sum + (Number(s.monthlySalary) || Number(s.monthly_salary) || 0),
    0
  );

  const loanBalance = Number(mgmtState.bankLoanBalance) || 0;
  const loanInterest = Math.round(loanBalance * 0.05);
  const totalBill = rent + staffSalaries + loanInterest;

  gameState.cash = (Number(gameState.cash) || 0) - totalBill;

  if (gameState.cash < 0) {
    mgmtState.consecutiveDeficits = (Number(mgmtState.consecutiveDeficits) || 0) + 1;
  } else {
    mgmtState.consecutiveDeficits = 0;
  }

  if (typeof this.onMonthBilling === 'function') {
    this.onMonthBilling({
      rent,
      staffSalaries,
      loanInterest,
      totalBill,
      cashAfter: gameState.cash,
      consecutiveDeficits: mgmtState.consecutiveDeficits
    });
  }

  if (mgmtState.consecutiveDeficits >= 3 && typeof this.onBankruptcy === 'function') {
    this.onBankruptcy(mgmtState, gameState);
  }
};

ManagementEngine.prototype.getTotalBuff = function (mgmtState, buffType) {
  let total = 0;

  (mgmtState.furnitureLayout || []).forEach((slot) => {
    const item = FURNITURE_CATALOG.find((f) => f.id === slot.furnitureId);
    if (item && item.buffType === buffType) {
      total += Number(item.buffValue) || 0;
    }
  });

  (mgmtState.hiredStaff || []).forEach((st) => {
    if (st.buffType === buffType) {
      total += Number(st.buffValue) || 0;
    }
  });

  return total;
};

ManagementEngine.prototype.getBestStaffByRole = function (mgmtState, roleCode) {
  const candidates = (mgmtState.hiredStaff || []).filter((s) => s.roleCode === roleCode);
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (Number(b.skillLevel) || 1) - (Number(a.skillLevel) || 1));
  return candidates[0];
};

ManagementEngine.prototype.upgradeOffice = function (mgmtState, gameState, nextTierObj) {
  if (!nextTierObj) return { ok: false, message: 'Tier kantor tujuan tidak ditemukan.' };
  const targetTier = Number(nextTierObj.tier);
  if (targetTier <= Number(mgmtState.officeTier)) {
    return { ok: false, message: 'Kantor sudah berada pada tier tersebut atau lebih tinggi.' };
  }
  if (Number(gameState.reputation) < Number(nextTierObj.min_reputation || 1)) {
    return { ok: false, message: `Reputasi minimal ★ ${nextTierObj.min_reputation} untuk upgrade ke ${nextTierObj.name}.` };
  }
  const cost = Number(nextTierObj.upgrade_cost) || 0;
  if (Number(gameState.cash) < cost) {
    return { ok: false, message: 'Kas agensi tidak cukup untuk upgrade kantor.' };
  }

  gameState.cash -= cost;
  mgmtState.officeTier = targetTier;
  return { ok: true, message: `Kantor resmi naik ke ${nextTierObj.name}!` };
};

ManagementEngine.prototype.applyStudioTheme = function (mgmtState, gameState, themeId) {
  if (Number(mgmtState.officeTier) < 4) {
    return { ok: false, message: 'Kustomisasi Tema Studio 3D terbuka mulai Kantor Tier 4 (Penthouse).' };
  }
  const theme = STUDIO_THEMES[themeId];
  if (!theme) return { ok: false, message: 'Tema studio tidak valid.' };

  const themeCost = 15000000;
  if (mgmtState.officeTheme !== themeId) {
    if (Number(gameState.cash) < themeCost) {
      return { ok: false, message: 'Kas tidak cukup untuk renovasi tema studio (Rp 15.000.000).' };
    }
    gameState.cash -= themeCost;
    mgmtState.officeTheme = themeId;
  }
  return { ok: true, message: `Tema interior kantor diperbarui ke ${theme.name}!` };
};

ManagementEngine.prototype.buyFurniture = function (mgmtState, gameState, furnitureId, maxSlots = 2) {
  const item = FURNITURE_CATALOG.find((f) => f.id === furnitureId);
  if (!item) return { ok: false, message: 'Furnitur tidak ditemukan.' };

  mgmtState.furnitureLayout = Array.isArray(mgmtState.furnitureLayout) ? mgmtState.furnitureLayout : [];
  if (mgmtState.furnitureLayout.some((s) => s.furnitureId === furnitureId)) {
    return { ok: false, message: `${item.name} sudah terpasang di kantor.` };
  }
  if (mgmtState.furnitureLayout.length >= maxSlots) {
    return { ok: false, message: `Slot furnitur kantor penuh (${maxSlots}/${maxSlots}). Upgrade tier kantor untuk menambah slot.` };
  }
  const cost = Number(item.cost) || 0;
  if (Number(gameState.cash) < cost) {
    return { ok: false, message: 'Kas agensi tidak cukup untuk membeli furnitur ini.' };
  }

  gameState.cash -= cost;
  mgmtState.furnitureLayout.push({
    furnitureId: item.id,
    slotIndex: mgmtState.furnitureLayout.length
  });
  return { ok: true, message: `${item.name} berhasil dipasang di kantor 3D!` };
};

ManagementEngine.prototype.hireStaff = function (mgmtState, gameState, candidateObj, maxStaffCapacity = 1) {
  if (!candidateObj) return { ok: false, message: 'Kandidat kru tidak ditemukan.' };
  mgmtState.hiredStaff = Array.isArray(mgmtState.hiredStaff) ? mgmtState.hiredStaff : [];

  if (mgmtState.hiredStaff.some((s) => s.candidateId === candidateObj.id)) {
    return { ok: false, message: `${candidateObj.name} sudah bergabung di agensi.` };
  }
  if (mgmtState.hiredStaff.length >= maxStaffCapacity) {
    return { ok: false, message: `Kapasitas kru penuh (${maxStaffCapacity}/${maxStaffCapacity}). Upgrade tier kantor untuk menambah kursi kru.` };
  }

  const hiringFee = Number(candidateObj.hiring_fee) || 0;
  if (Number(gameState.cash) < hiringFee) {
    return { ok: false, message: 'Kas agensi tidak cukup untuk biaya rekrutmen awal.' };
  }

  gameState.cash -= hiringFee;
  mgmtState.hiredStaff.push({
    candidateId: candidateObj.id,
    name: candidateObj.name,
    roleCode: candidateObj.role_code,
    roleTitle: candidateObj.role_title,
    skillLevel: Number(candidateObj.skill_level) || 1,
    monthlySalary: Number(candidateObj.monthly_salary) || 0,
    buffType: candidateObj.buff_type,
    buffValue: Number(candidateObj.buff_value) || 0,
    hiredDay: mgmtState.inGameDay
  });

  return { ok: true, message: `${candidateObj.name} resmi bergabung sebagai ${candidateObj.role_title}!` };
};

ManagementEngine.prototype.dismissStaff = function (mgmtState, candidateId) {
  const before = (mgmtState.hiredStaff || []).length;
  mgmtState.hiredStaff = (mgmtState.hiredStaff || []).filter((s) => s.candidateId !== candidateId);
  if (mgmtState.hiredStaff.length === before) {
    return { ok: false, message: 'Kru tidak ditemukan.' };
  }
  return { ok: true, message: 'Kontrak kru telah diakhiri.' };
};

ManagementEngine.prototype.evaluateArtistNegotiation = function (mgmtState, gameState, artistObj, offerMultiplier = 1.0) {
  const hist = (mgmtState.artistHistory && mgmtState.artistHistory[artistObj.id]) || { defaultCount: 0, hesitationLevel: 0 };
  const arStaff = this.getBestStaffByRole(mgmtState, 'ARTIST_RELATIONS');
  const staffBonus = arStaff ? (Number(arStaff.skillLevel) * 0.06) : 0;
  const deskBonus = this.getTotalBuff(mgmtState, 'NEGOTIATION_CHANCE');
  const repFactor = (Number(gameState.reputation) - 1.0) * 0.08;
  const hesitationPenalty = hist.hesitationLevel * 0.14;
  const offerBonus = (Number(offerMultiplier) - 1.0) * 0.35;

  const rawChance = 0.62 + staffBonus + deskBonus + repFactor + offerBonus - hesitationPenalty;
  const chance = Math.max(0.15, Math.min(0.96, rawChance));
  const accepted = Math.random() <= chance;

  const baseDp = artistObj.origin === 'INTERNATIONAL' ? 0.40 : 0.30;
  const dpPercentage = Math.min(0.65, baseDp + hist.hesitationLevel * 0.08);

  return {
    accepted,
    successChance: Math.round(chance * 100),
    dpPercentage,
    handledByStaff: arStaff ? `${arStaff.name} (Lv.${arStaff.skillLevel})` : 'Founder Langsung'
  };
};

ManagementEngine.prototype.createArtistContract = function (mgmtState, artistObj, agreedFee, dpPercentage = 0.3) {
  mgmtState.contracts = Array.isArray(mgmtState.contracts) ? mgmtState.contracts : [];
  const totalFee = Number(agreedFee) || Number(artistObj.fee) || 0;
  const dpAmount = Math.round(totalFee * dpPercentage);
  const ridersList = Array.isArray(artistObj.riders) && artistObj.riders.length > 0
    ? artistObj.riders
    : ['Stage Monitor & Rider Teknis Standar', 'Katering & Ruang Tunggu Artis'];

  const contract = {
    contractId: 'CTR-' + artistObj.id + '-' + Date.now().toString(36).toUpperCase(),
    artistId: artistObj.id,
    artistName: artistObj.name,
    totalFee,
    dpPercentage,
    dpAmount,
    dpPaid: false,
    dpDeadlineDay: (Number(mgmtState.inGameDay) || 1) + 3,
    status: 'PENDING_DP',
    riders: ridersList.map((label, idx) => ({
      id: `R-${idx + 1}`,
      label,
      cost: Math.max(1500000, Math.round(totalFee * 0.08)),
      fulfilled: false
    }))
  };

  mgmtState.contracts.push(contract);
  return contract;
};

ManagementEngine.prototype.payArtistDP = function (mgmtState, gameState, contractId) {
  const ctr = (mgmtState.contracts || []).find((c) => c.contractId === contractId);
  if (!ctr) return { ok: false, message: 'Kontrak artis tidak ditemukan.' };
  if (ctr.dpPaid) return { ok: false, message: 'DP artis ini sudah lunas.' };

  const dp = Number(ctr.dpAmount) || 0;
  if (Number(gameState.cash) < dp) {
    return { ok: false, message: 'Kas agensi tidak cukup untuk membayar DP artis.' };
  }

  gameState.cash -= dp;
  ctr.dpPaid = true;
  ctr.status = 'ACTIVE';
  return { ok: true, message: `DP ${ctr.artistName} lunas! Kontrak resmi aktif.` };
};

ManagementEngine.prototype.fulfillSingleRider = function (mgmtState, gameState, contractId, riderId) {
  const ctr = (mgmtState.contracts || []).find((c) => c.contractId === contractId);
  if (!ctr) return { ok: false, message: 'Kontrak tidak ditemukan.' };
  const rider = (ctr.riders || []).find((r) => r.id === riderId);
  if (!rider) return { ok: false, message: 'Item riders tidak ditemukan.' };
  if (rider.fulfilled) return { ok: false, message: 'Item riders sudah terpenuhi.' };

  const prodDiscount = Math.min(0.45, this.getTotalBuff(mgmtState, 'PRODUCTION_DISCOUNT'));
  const finalCost = Math.round((Number(rider.cost) || 0) * (1 - prodDiscount));

  if (Number(gameState.cash) < finalCost) {
    return { ok: false, message: 'Kas tidak cukup untuk memenuhi item riders ini.' };
  }

  gameState.cash -= finalCost;
  rider.fulfilled = true;
  return { ok: true, message: `Rider "${rider.label}" terpenuhi!` };
};

ManagementEngine.prototype.startOutboundSponsorPitch = function (mgmtState, gameState, sponsorObj) {
  if (!sponsorObj) return { ok: false, message: 'Data sponsor tidak ditemukan.' };
  mgmtState.activeSponsorSearches = Array.isArray(mgmtState.activeSponsorSearches) ? mgmtState.activeSponsorSearches : [];

  if (mgmtState.activeSponsorSearches.some((s) => s.sponsorId === sponsorObj.id)) {
    return { ok: false, message: 'Proposal pitching untuk sponsor ini sedang berjalan.' };
  }

  const cost = Number(sponsorObj.search_cost) || 5000000;
  if (Number(gameState.cash) < cost) {
    return { ok: false, message: 'Kas agensi tidak cukup untuk biaya pitching sponsor.' };
  }

  gameState.cash -= cost;
  const spStaff = this.getBestStaffByRole(mgmtState, 'SPONSOR_SALES');
  const staffBonus = spStaff ? (Number(spStaff.skillLevel) * 0.08) : 0;
  const loungeBonus = this.getTotalBuff(mgmtState, 'SPONSOR_BONUS');
  const successChance = Math.max(0.25, Math.min(0.95, 0.55 + staffBonus + loungeBonus));
  const durationDays = Math.max(1, Number(sponsorObj.search_days) || 3);

  mgmtState.activeSponsorSearches.push({
    sponsorId: sponsorObj.id,
    sponsorName: sponsorObj.name,
    startDay: mgmtState.inGameDay,
    finishDay: mgmtState.inGameDay + durationDays,
    successChance,
    readyToClaim: false
  });

  return { ok: true, message: `Proposal dikirim ke ${sponsorObj.name}. Hasil keluar dalam ${durationDays} hari.` };
};

ManagementEngine.prototype.claimOutboundSponsor = function (mgmtState, gameState, sponsorId) {
  const idx = (mgmtState.activeSponsorSearches || []).findIndex((s) => s.sponsorId === sponsorId);
  if (idx === -1) return { ok: false, message: 'Data pitching tidak ditemukan.' };
  const item = mgmtState.activeSponsorSearches[idx];
  if (!item.readyToClaim && Number(mgmtState.inGameDay) < Number(item.finishDay)) {
    return { ok: false, message: 'Proses pitching belum selesai.' };
  }

  mgmtState.activeSponsorSearches.splice(idx, 1);
  const won = Math.random() <= Number(item.successChance || 0.6);
  if (!won) {
    return { ok: false, message: `${item.sponsorName} menolak proposal kali ini. Tingkatkan Hype & Reputasi lalu coba lagi.` };
  }

  return { ok: true, won: true, sponsorId, message: `Selamat! ${item.sponsorName} menyetujui kerja sama outbound!` };
};

ManagementEngine.prototype.takeBankLoan = function (mgmtState, gameState, amount) {
  const amt = Number(amount) || 0;
  if (amt <= 0) return { ok: false, message: 'Nominal pinjaman tidak valid.' };

  const maxLoan = (Number(mgmtState.officeTier) || 1) * 150000000;
  const currentDebt = Number(mgmtState.bankLoanBalance) || 0;
  if (currentDebt + amt > maxLoan) {
    return { ok: false, message: `Melebihi limit kredit kantor (Maksimal ${maxLoan.toLocaleString('id-ID')}).` };
  }

  mgmtState.bankLoanBalance = currentDebt + amt;
  gameState.cash = (Number(gameState.cash) || 0) + amt;
  return { ok: true, message: `Pinjaman bank cair! Kas bertambah Rp ${amt.toLocaleString('id-ID')}.` };
};

ManagementEngine.prototype.repayBankLoan = function (mgmtState, gameState, amount) {
  const currentDebt = Number(mgmtState.bankLoanBalance) || 0;
  if (currentDebt <= 0) return { ok: false, message: 'Tidak ada pinjaman bank aktif.' };

  const payAmt = Math.min(currentDebt, Math.max(0, Number(amount) || currentDebt));
  if (Number(gameState.cash) < payAmt) {
    return { ok: false, message: 'Kas agensi tidak cukup untuk mencicil pinjaman.' };
  }

  gameState.cash -= payAmt;
  mgmtState.bankLoanBalance = currentDebt - payAmt;
  return { ok: true, message: `Cicilan/pelunasan bank berhasil (Rp ${payAmt.toLocaleString('id-ID')}).` };
};
