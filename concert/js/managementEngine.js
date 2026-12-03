// concert/js/managementEngine.js

export const FURNITURE_CATALOG = [
    { id: 'coffee_corner', name: 'Espresso & Kopi Aren Bar', cost: 4500000, minTier: 1, buffType: 'ARTIST_NEGOTIATION', buffValue: 0.08, desc: '+8% peluang sukses negosiasi artis saat bertamu.' },
    { id: 'ergonomic_desks', name: 'Workstation Kru & Ticketing Pro', cost: 8000000, minTier: 1, buffType: 'TICKET_SALES', buffValue: 0.06, desc: '+6% kecepatan penjualan tiket presale.' },
    { id: 'pr_wall', name: 'Media & Press Wall LED', cost: 14000000, minTier: 2, buffType: 'HYPE_DAILY', buffValue: 1.5, desc: '+1.5 Hype otomatis setiap hari.' },
    { id: 'vip_lounge', name: 'VIP Artist Lounge Sofa', cost: 22000000, minTier: 2, buffType: 'HESITATION_REDUCE', buffValue: 0.15, desc: 'Mengurangi 15% keraguan artis yang pernah gagal DP.' },
    { id: 'sponsor_boardroom', name: 'Executive Pitching Boardroom', cost: 35000000, minTier: 3, buffType: 'SPONSOR_CHANCE', buffValue: 0.12, desc: '+12% peluang deal sponsor outbound & nilai kontrak.' },
    { id: 'acoustics_lab', name: 'Pre-Production Sound & Lighting Lab', cost: 65000000, minTier: 4, buffType: 'SHOW_QUALITY', buffValue: 0.10, desc: '+10% skor kualitas panggung & kepuasan penonton.' }
];

export const STUDIO_THEMES = {
    modern_dark: { id: 'modern_dark', name: 'Obsidian Glass (Default)', cost: 0, wallColor: 0x161922, floorColor: 0x0f1117, accentColor: 0x6366f1 },
    industrial_loft: { id: 'industrial_loft', name: 'Industrial Brick & Steel', cost: 15000000, wallColor: 0x4a2c2a, floorColor: 0x2b2b2b, accentColor: 0xf59e0b },
    cyber_neon: { id: 'cyber_neon', name: 'Cyberpunk Neon Studio', cost: 25000000, wallColor: 0x0d0b1e, floorColor: 0x070612, accentColor: 0xec4899 },
    minimalist_wood: { id: 'minimalist_wood', name: 'Scandinavian Warm Oak', cost: 18000000, wallColor: 0xe5e0d8, floorColor: 0x8c6239, accentColor: 0x10b981 }
};

export class ManagementEngine {
    constructor(callbacks = {}) {
        this.onDayAdvance = callbacks.onDayAdvance || (() => {});
        this.onTimePhaseChange = callbacks.onTimePhaseChange || (() => {});
        this.onShowDayReached = callbacks.onShowDayReached || (() => {});
        this.onSwitchToVenueH7 = callbacks.onSwitchToVenueH7 || (() => {});
        this.onNotification = callbacks.onNotification || (() => {});
        this.onBankruptcy = callbacks.onBankruptcy || (() => {});
        this.onStateDirty = callbacks.onStateDirty || (() => {});

        this.timeScale = 1; // 0 = Pause, 1, 2, 4
        this.currentTimePhase = 'PAGI'; // PAGI | SIANG | SORE | MALAM
        this.autoSwitchedH7 = false;
    }

    createDefaultState() {
        return {
            inGameDay: 1,
            dayProgress: 0.15, // 0.0 - 1.0 (mulai pagi)
            dayDurationSec: this._randomDayDuration(), // 120 - 180 detik real-time
            officeTier: 1,
            officeTheme: 'modern_dark',
            furnitureLayout: [], // [{ slotIndex, furnitureId }]
            bankLoanBalance: 0,
            consecutiveNegativeRent: 0,
            isBankrupt: false,
            concertSchedule: {
                isPlanned: false,
                concertName: '',
                venueId: null,
                targetShowDay: null,
                daysRemaining: null
            },
            contracts: [], // [{ id, artistId, artistName, totalFee, dpAmount, dpPaid, dpDeadlineDay, status, crewCount, privateCrewOnly, riders: [] }]
            artistHistory: {}, // { [artistId]: { defaultCount, hesitationLevel } }
            activeSponsorSearches: [], // [{ sponsorId, sponsorName, finishDay, offerAmount }]
            activeViewMode: 'OFFICE' // 'OFFICE' | 'VENUE'
        };
    }

    _randomDayDuration() {
        return Math.floor(120 + Math.random() * 61); // 120s (2 menit) s/d 180s (3 menit)
    }

    setTimeScale(scale) {
        this.timeScale = scale;
    }

    getTimePhase(progress) {
        if (progress < 0.28) return 'PAGI';
        if (progress < 0.62) return 'SIANG';
        if (progress < 0.82) return 'SORE';
        return 'MALAM';
    }

    getClockString(progress) {
        const totalMinutes = Math.floor(((progress * 24) + 6) % 24 * 60);
        const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
        const mm = String(totalMinutes % 60).padStart(2, '0');
        return `${hh}:${mm}`;
    }

    update(deltaSec, state, agency) {
        if (!state || state.isBankrupt || this.timeScale === 0) return;

        const duration = state.dayDurationSec || 150;
        state.dayProgress += (deltaSec * this.timeScale) / duration;

        const newPhase = this.getTimePhase(state.dayProgress);
        if (newPhase !== this.currentTimePhase) {
            this.currentTimePhase = newPhase;
            this.onTimePhaseChange(newPhase, state.dayProgress);
        }

        if (state.dayProgress >= 1.0) {
            state.dayProgress -= 1.0;
            state.dayDurationSec = this._randomDayDuration();
            this._processNewDay(state, agency);
        }
    }

    _processNewDay(state, agency) {
        state.inGameDay += 1;
        const day = state.inGameDay;

        // 1. Buff Hype Harian dari Furnitur Kantor
        const dailyHypeBuff = this.getTotalBuff(state, 'HYPE_DAILY');
        if (dailyHypeBuff > 0 && agency) {
            agency.hype = Math.min(100, (agency.hype || 0) + dailyHypeBuff);
        }

        // 2. Cek Tenggat DP Artis (Maksimal 3 Hari)
        state.contracts.forEach(contract => {
            if (contract.status === 'PENDING_DP' && !contract.dpPaid && day > contract.dpDeadlineDay) {
                contract.status = 'DEFAULTED';
                const hist = state.artistHistory[contract.artistId] || { defaultCount: 0, hesitationLevel: 0 };
                hist.defaultCount += 1;
                hist.hesitationLevel = Math.min(1.0, +(hist.hesitationLevel + 0.35).toFixed(2));
                state.artistHistory[contract.artistId] = hist;

                agency.reputation = Math.max(1.0, +(agency.reputation - 0.25).toFixed(2));
                this.onNotification(`WANPRESTASI: Tenggat DP 3 hari untuk ${contract.artistName} lewat! Kontrak batal & reputasi turun.`, 'error');
            }
        });

        // 3. Cek Pencarian Sponsor Outbound yang Selesai
        state.activeSponsorSearches = state.activeSponsorSearches.filter(search => {
            if (day >= search.finishDay) {
                this.onNotification(`Pitching sponsor ${search.sponsorName} berhasil! Penawaran Rp ${search.offerAmount.toLocaleString('id-ID')} siap diklaim.`, 'success');
                search.readyToClaim = true;
            }
            return true;
        });

        // 4. Potongan Sewa / Maintenance Kantor setiap 30 Hari
        if (day % 30 === 0) {
            this._processMonthlyRentAndLoan(state, agency);
        }

        // 5. Hitung Mundur Konser & Transisi Otomatis H-7 ke Venue
        if (state.concertSchedule?.isPlanned && state.concertSchedule.targetShowDay) {
            const rem = state.concertSchedule.targetShowDay - day;
            state.concertSchedule.daysRemaining = rem;

            if (rem === 7 && !this.autoSwitchedH7) {
                this.autoSwitchedH7 = true;
                state.activeViewMode = 'VENUE';
                this.onSwitchToVenueH7(state);
                this.onNotification('H-7 KONSER! Kamera otomatis berpindah ke Venue untuk persiapan panggung & soundcheck.', 'info');
            } else if (rem <= 0) {
                this.onShowDayReached(state);
            }
        }

        this.onDayAdvance(day, state);
        this.onStateDirty();
    }

    _processMonthlyRentAndLoan(state, agency, officeTiers = []) {
        const tierInfo = officeTiers.find(t => t.tier === state.officeTier) || { monthly_rent: 7500000, name: 'Kantor Agensi' };
        const loanInterest = Math.round((state.bankLoanBalance || 0) * 0.05); // Bunga 5% per 30 hari
        const totalMonthlyBill = Number(tierInfo.monthly_rent) + loanInterest;

        agency.cash = (agency.cash || 0) - totalMonthlyBill;

        if (agency.cash < 0) {
            state.consecutiveNegativeRent = (state.consecutiveNegativeRent || 0) + 1;
            this.onNotification(
                `Tagihan bulanan Rp ${totalMonthlyBill.toLocaleString('id-ID')} membuat kas MINUS! Peringatan kebangkrutan (${state.consecutiveNegativeRent}/3).`,
                'warning'
            );

            if (state.consecutiveNegativeRent >= 3) {
                state.isBankrupt = true;
                this.onBankruptcy(state, agency);
            }
        } else {
            state.consecutiveNegativeRent = 0;
            this.onNotification(`Sewa & maintenance bulanan kantor sebesar Rp ${totalMonthlyBill.toLocaleString('id-ID')} lunas terbayar.`, 'info');
        }
    }

    // --- PINJAMAN BANK ---
    takeBankLoan(state, agency, amount) {
        const maxLoan = state.officeTier * 150000000;
        if ((state.bankLoanBalance + amount) > maxLoan) {
            return { ok: false, message: `Limit pinjaman untuk tier kantor saat ini maksimal Rp ${maxLoan.toLocaleString('id-ID')}.` };
        }
        state.bankLoanBalance += amount;
        agency.cash += amount;
        this.onStateDirty();
        return { ok: true, message: `Pinjaman bank Rp ${amount.toLocaleString('id-ID')} cair ke kas agensi.` };
    }

    repayBankLoan(state, agency, amount) {
        const pay = Math.min(amount, state.bankLoanBalance, agency.cash);
        if (pay <= 0) return { ok: false, message: 'Saldo kas tidak cukup atau tidak ada hutang aktif.' };
        agency.cash -= pay;
        state.bankLoanBalance -= pay;
        this.onStateDirty();
        return { ok: true, message: `Berhasil melunasi hutang bank sebesar Rp ${pay.toLocaleString('id-ID')}.` };
    }

    // --- UPGRADE KANTOR, FURNITUR & TEMA STUDIO ---
    upgradeOffice(state, agency, targetTierObj) {
        if (!targetTierObj || targetTierObj.tier <= state.officeTier) {
            return { ok: false, message: 'Tier kantor tidak valid.' };
        }
        if ((agency.reputation || 1) < Number(targetTierObj.min_reputation)) {
            return { ok: false, message: `Reputasi minimal ${targetTierObj.min_reputation} dibutuhkan untuk kantor ini.` };
        }
        if (agency.cash < Number(targetTierObj.purchase_cost)) {
            return { ok: false, message: 'Kas agensi tidak cukup untuk biaya perpindahan/pembelian kantor.' };
        }

        agency.cash -= Number(targetTierObj.purchase_cost);
        state.officeTier = targetTierObj.tier;
        this.onStateDirty();
        return { ok: true, message: `Selamat! Agensi resmi pindah ke ${targetTierObj.name}.` };
    }

    buyFurniture(state, agency, furnitureId, maxSlots) {
        const item = FURNITURE_CATALOG.find(f => f.id === furnitureId);
        if (!item) return { ok: false, message: 'Furnitur tidak ditemukan.' };
        if (state.officeTier < item.minTier) return { ok: false, message: `Membutuhkan Kantor Tier ${item.minTier}.` };
        if (state.furnitureLayout.length >= maxSlots) return { ok: false, message: 'Slot furnitur kantor sudah penuh.' };
        if (state.furnitureLayout.some(f => f.furnitureId === furnitureId)) return { ok: false, message: 'Furnitur ini sudah terpasang di kantor.' };
        if (agency.cash < item.cost) return { ok: false, message: 'Kas agensi tidak mencukupi.' };

        agency.cash -= item.cost;
        state.furnitureLayout.push({
            slotIndex: state.furnitureLayout.length,
            furnitureId: item.id
        });
        this.onStateDirty();
        return { ok: true, message: `${item.name} berhasil dipasang di kantor!` };
    }

    applyStudioTheme(state, agency, themeId) {
        if (state.officeTier < 4) {
            return { ok: false, message: 'Modifikasi tema interior hanya tersedia di Tier 4 (Creative Studio Milik Sendiri).' };
        }
        const theme = STUDIO_THEMES[themeId];
        if (!theme) return { ok: false, message: 'Tema tidak ditemukan.' };
        if (agency.cash < theme.cost) return { ok: false, message: 'Kas tidak cukup untuk renovasi tema interior.' };

        agency.cash -= theme.cost;
        state.officeTheme = themeId;
        this.onStateDirty();
        return { ok: true, message: `Tema interior studio diubah ke ${theme.name}.` };
    }

    getTotalBuff(state, buffType) {
        return (state.furnitureLayout || []).reduce((sum, slot) => {
            const item = FURNITURE_CATALOG.find(f => f.id === slot.furnitureId);
            return item && item.buffType === buffType ? sum + item.buffValue : sum;
        }, 0);
    }

    // --- NEGOSIASI ARTIS, DP 3 HARI & RIDERS LOGISTIK ---
    evaluateArtistNegotiation(state, agency, artist, offeredFeeRatio = 1.0) {
        const hist = state.artistHistory[artist.id] || { defaultCount: 0, hesitationLevel: 0 };
        const hesitationReduction = this.getTotalBuff(state, 'HESITATION_REDUCE');
        const effectiveHesitation = Math.max(0, hist.hesitationLevel - hesitationReduction);

        const negoBuff = this.getTotalBuff(state, 'ARTIST_NEGOTIATION');
        const repBonus = ((agency.reputation || 1) - 1) * 0.12;
        const difficulty = Number(artist.negotiation_difficulty || 0.25);

        const successChance = Math.min(0.95, Math.max(0.10, (0.65 + repBonus + negoBuff + (offeredFeeRatio - 1.0) * 0.8) - difficulty - (effectiveHesitation * 0.5)));
        const roll = Math.random();

        // Jika ragu karena pernah gagal bayar DP, artis menuntut DP awal lebih besar (misal 50% vs 30%)
        const dpPercentage = effectiveHesitation > 0 ? Math.min(0.75, 0.30 + effectiveHesitation * 0.4) : 0.30;

        return {
            accepted: roll <= successChance,
            successChance: Math.round(successChance * 100),
            effectiveHesitation,
            dpPercentage
        };
    }

    createArtistContract(state, artist, agreedFee, dpPercentage) {
        const dpAmount = Math.round(agreedFee * dpPercentage);
        const riders = (artist.required_riders || []).map(r => ({
            ...r,
            fulfilled: false
        }));

        const contract = {
            id: `CTR-${Date.now()}-${Math.floor(Math.random() * 999)}`,
            artistId: artist.id,
            artistName: artist.name,
            totalFee: agreedFee,
            dpAmount,
            dpPaid: false,
            dpDeadlineDay: state.inGameDay + 3, // Maksimal 3 hari in-game
            status: 'PENDING_DP', // PENDING_DP | ACTIVE | DEFAULTED
            crewCount: artist.crew_count || 6,
            privateCrewOnly: Boolean(artist.private_crew_only),
            riders
        };

        state.contracts.push(contract);
        this.onStateDirty();
        return contract;
    }

    payArtistDP(state, agency, contractId) {
        const contract = state.contracts.find(c => c.id === contractId);
        if (!contract || contract.status !== 'PENDING_DP') return { ok: false, message: 'Kontrak tidak valid atau sudah lewat tenggat.' };
        if (agency.cash < contract.dpAmount) return { ok: false, message: 'Kas agensi tidak mencukupi untuk membayar DP.' };

        agency.cash -= contract.dpAmount;
        contract.dpPaid = true;
        contract.status = 'ACTIVE';
        this.onStateDirty();
        return { ok: true, message: `DP ${contract.artistName} lunas! Segera penuhi logistik & riders sebelum Hari-H.` };
    }

    fulfillSingleRider(state, agency, contractId, riderId) {
        const contract = state.contracts.find(c => c.id === contractId);
        if (!contract || contract.status !== 'ACTIVE') return { ok: false, message: 'Kontrak artis belum aktif (lunasi DP terlebih dahulu).' };

        const rider = contract.riders.find(r => r.id === riderId);
        if (!rider) return { ok: false, message: 'Item riders tidak ditemukan.' };
        if (rider.fulfilled) return { ok: false, message: 'Riders ini sudah terpenuhi.' };
        if (agency.cash < rider.cost) return { ok: false, message: 'Kas agensi tidak mencukupi untuk membeli kebutuhan logistik ini.' };

        agency.cash -= rider.cost;
        rider.fulfilled = true;
        this.onStateDirty();
        return { ok: true, message: `Logistik "${rider.name}" untuk ${contract.artistName} berhasil dipesan!` };
    }
}
