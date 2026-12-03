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
        this.officeTiersCache = [];
    }

    setOfficeTiers(tiers = []) {
        this.officeTiersCache = tiers;
    }

    createDefaultState() {
        return {
            inGameDay: 1,
            dayProgress: 0.15, // 0.0 - 1.0 (mulai pagi)
            dayDurationSec: this._randomDayDuration(), // 120 - 180 detik real-time
            officeTier: 1,
            officeTheme: 'modern_dark',
            furnitureLayout: [], // [{ slotIndex, furnitureId }]
            hiredStaff: [], // [{ candidateId, name, nickname, gender, age, hometown, staffTier, roleId, title, monthlySalary, buffType, buffValue, baseSuccessRate, maxTargetTier, completedTasks, morale, assignedTask }]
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
            artistHistory: {}, // { [artistId]: { artistName, defaultCount, hesitationLevel } }
            activeSponsorSearches: [], // [{ sponsorId, sponsorName, finishDay, offerAmount, successChance, readyToClaim, succeeded }]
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

        // 1. Buff Hype Harian dari Furnitur & Tim PR/Ticketing
        const dailyHypeBuff = this.getTotalBuff(state, 'HYPE_DAILY');
        if (dailyHypeBuff > 0 && agency) {
            agency.hype = Math.min(100, +(Number(agency.hype || 0) + dailyHypeBuff).toFixed(1));
        }

        // 2. Pemulihan Morale Harian Kru (jika kas agensi sehat / tidak minus)
        if ((agency.cash || 0) >= 0 && Array.isArray(state.hiredStaff)) {
            state.hiredStaff.forEach(staff => {
                staff.morale = Math.min(100, (staff.morale ?? 100) + 3);
            });
        }

        // 3. Cek Tenggat DP Artis (Maksimal 3 Hari)
        state.contracts.forEach(contract => {
            if (contract.status === 'PENDING_DP' && !contract.dpPaid && day > contract.dpDeadlineDay) {
                contract.status = 'DEFAULTED';
                const hist = state.artistHistory[contract.artistId] || { artistName: contract.artistName, defaultCount: 0, hesitationLevel: 0 };
                hist.artistName = contract.artistName;
                hist.defaultCount += 1;
                hist.hesitationLevel = Math.min(1.0, +(hist.hesitationLevel + 0.35).toFixed(2));
                state.artistHistory[contract.artistId] = hist;

                agency.reputation = Math.max(1.0, +(agency.reputation - 0.25).toFixed(2));
                this.onNotification(`WANPRESTASI: Tenggat DP 3 hari untuk ${contract.artistName} lewat! Kontrak batal & reputasi turun.`, 'error');
            }
        });

        // 4. Cek Pencarian Sponsor Outbound yang Selesai
        state.activeSponsorSearches.forEach(search => {
            if (!search.readyToClaim && day >= search.finishDay) {
                search.readyToClaim = true;
                const roll = Math.random();
                search.succeeded = roll <= (search.successChance || 0.65);

                if (search.succeeded) {
                    this.onNotification(`Pitching sponsor ${search.sponsorName} BERHASIL! Dana Rp ${search.offerAmount.toLocaleString('id-ID')} siap diklaim.`, 'success');
                } else {
                    this.onNotification(`Pitching sponsor ${search.sponsorName} DITOLAK. Tingkatkan tier kru Sponsorship atau reputasi agensi.`, 'warning');
                }
            }
        });

        // 5. Potongan Sewa Kantor, Gaji Kru & Bunga Pinjaman setiap 30 Hari
        if (day % 30 === 0) {
            this._processMonthlyRentAndLoan(state, agency, this.officeTiersCache);
        }

        // 6. Hitung Mundur Konser & Transisi Otomatis H-7 ke Venue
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
        const staffPayroll = this.getTotalMonthlyPayroll(state);
        const totalMonthlyBill = Number(tierInfo.monthly_rent) + loanInterest + staffPayroll;

        agency.cash = (agency.cash || 0) - totalMonthlyBill;

        if (agency.cash < 0) {
            state.consecutiveNegativeRent = (state.consecutiveNegativeRent || 0) + 1;

            // Morale seluruh kru turun drastis jika gaji & operasional telat/minus
            (state.hiredStaff || []).forEach(staff => {
                staff.morale = Math.max(15, (staff.morale ?? 100) - 25);
            });

            this.onNotification(
                `Tagihan bulanan (Sewa + Gaji Kru + Bunga) Rp ${totalMonthlyBill.toLocaleString('id-ID')} membuat kas MINUS! Peringatan kebangkrutan (${state.consecutiveNegativeRent}/3).`,
                'warning'
            );

            if (state.consecutiveNegativeRent >= 3) {
                state.isBankrupt = true;
                this.onBankruptcy(state, agency);
            }
        } else {
            state.consecutiveNegativeRent = 0;
            this.onNotification(
                `Tagihan bulanan Rp ${totalMonthlyBill.toLocaleString('id-ID')} (Sewa Kantor + Gaji ${state.hiredStaff?.length || 0} Kru) lunas terbayar.`,
                'info'
            );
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

    // --- REKRUTMEN, GAJI & TINGKAT KESUKSESAN KRU PROMOTOR ---
    hireStaff(state, agency, candidate, maxStaffCapacity) {
        if (!candidate) return { ok: false, message: 'Data kandidat kru tidak valid.' };
        if (state.officeTier < Number(candidate.min_office_tier || 1)) {
            return { ok: false, message: `Membutuhkan Kantor Tier ${candidate.min_office_tier}.` };
        }
        if ((state.hiredStaff || []).length >= maxStaffCapacity) {
            return { ok: false, message: `Kapasitas kantor penuh (Maks. ${maxStaffCapacity} kru). Upgrade kantor terlebih dahulu.` };
        }
        if ((state.hiredStaff || []).some(s => s.candidateId === candidate.id)) {
            return { ok: false, message: `${candidate.full_name} sudah bergabung di tim agensi.` };
        }
        const hireCost = Number(candidate.hire_cost || 0);
        if (agency.cash < hireCost) {
            return { ok: false, message: 'Kas agensi tidak cukup untuk biaya rekrutmen awal.' };
        }

        agency.cash -= hireCost;
        state.hiredStaff = state.hiredStaff || [];
        state.hiredStaff.push({
            candidateId: candidate.id,
            name: candidate.full_name,
            nickname: candidate.nickname,
            gender: candidate.gender || 'MALE',
            age: candidate.age || 24,
            hometown: candidate.hometown || 'Jakarta',
            staffTier: candidate.staff_tier || 'JUNIOR',
            roleId: candidate.role_id,
            title: candidate.role_title,
            monthlySalary: Number(candidate.monthly_salary || 0),
            buffType: candidate.buff_type,
            buffValue: Number(candidate.buff_value || 0),
            baseSuccessRate: Number(candidate.base_success_rate || 0.60),
            maxTargetTier: Number(candidate.max_target_tier || 1),
            completedTasks: 0,
            morale: 100,
            assignedTask: 'STANDBY'
        });

        this.onStateDirty();
        return {
            ok: true,
            message: `${candidate.full_name} [${candidate.staff_tier}] resmi bergabung sebagai ${candidate.role_title}!`
        };
    }

    dismissStaff(state, candidateId) {
        const idx = (state.hiredStaff || []).findIndex(s => s.candidateId === candidateId);
        if (idx === -1) return { ok: false, message: 'Kru tidak ditemukan.' };
        const removed = state.hiredStaff.splice(idx, 1)[0];
        this.onStateDirty();
        return { ok: true, message: `${removed.name} telah diberhentikan dari tim agensi.` };
    }

    getTotalMonthlyPayroll(state) {
        return (state.hiredStaff || []).reduce((sum, s) => sum + Number(s.monthlySalary || 0), 0);
    }

    evaluateStaffTaskSuccess(staff, targetDifficultyTier = 1) {
        if (!staff) return { success: false, finalRatePercent: 0, tierPenaltyApplied: false };

        const baseRate = Number(staff.baseSuccessRate || 0.60);
        const moraleFactor = ((staff.morale ?? 100) - 80) * 0.002;
        const experienceBonus = Math.min(0.06, (staff.completedTasks || 0) * 0.01);

        // Penalti jika kru tier rendah menangani target kesulitan tinggi
        const tierGap = Math.max(0, targetDifficultyTier - (staff.maxTargetTier || 1));
        const tierPenalty = tierGap * 0.18;

        const finalRate = Math.min(0.99, Math.max(0.10, baseRate + moraleFactor + experienceBonus - tierPenalty));
        const isSuccess = Math.random() <= finalRate;

        if (isSuccess) {
            staff.completedTasks = (staff.completedTasks || 0) + 1;
            staff.morale = Math.min(100, (staff.morale ?? 100) + 2);
        } else {
            staff.morale = Math.max(25, (staff.morale ?? 100) - 8);
        }

        return {
            success: isSuccess,
            finalRatePercent: Math.round(finalRate * 100),
            tierPenaltyApplied: tierGap > 0
        };
    }

    // --- AKUMULASI BUFF GABUNGAN (FURNITUR + KRU) ---
    getTotalBuff(state, buffType) {
        const furnitureBuff = (state.furnitureLayout || []).reduce((sum, slot) => {
            const item = FURNITURE_CATALOG.find(f => f.id === slot.furnitureId);
            return item && item.buffType === buffType ? sum + item.buffValue : sum;
        }, 0);

        const staffBuff = (state.hiredStaff || []).reduce((sum, staff) => {
            if (staff.buffType !== buffType) return sum;
            const moraleMultiplier = (staff.morale ?? 100) >= 50 ? 1.0 : 0.5;
            return sum + (Number(staff.buffValue || 0) * moraleMultiplier);
        }, 0);

        return +(furnitureBuff + staffBuff).toFixed(3);
    }

    // --- NEGOSIASI ARTIS, DP 3 HARI & RIDERS LOGISTIK ---
    evaluateArtistNegotiation(state, agency, artist, offeredFeeRatio = 1.0) {
        const hist = state.artistHistory[artist.id] || { defaultCount: 0, hesitationLevel: 0 };
        const hesitationReduction = this.getTotalBuff(state, 'HESITATION_REDUCE');
        const effectiveHesitation = Math.max(0, hist.hesitationLevel - hesitationReduction);

        const negoBuff = this.getTotalBuff(state, 'ARTIST_NEGOTIATION');
        const repBonus = ((agency.reputation || 1) - 1) * 0.12;
        const difficulty = Number(artist.negotiation_difficulty || 0.25);

        // Jika ada kru Talent Liaison terbaik, gabungkan tingkat kesuksesannya
        const bestTalentStaff = (state.hiredStaff || [])
            .filter(s => s.roleId === 'talent_liaison')
            .sort((a, b) => (b.baseSuccessRate || 0) - (a.baseSuccessRate || 0))[0];

        const staffRateBonus = bestTalentStaff ? ((bestTalentStaff.baseSuccessRate - 0.55) * 0.35) : 0;

        const successChance = Math.min(
            0.96,
            Math.max(0.10, (0.60 + repBonus + negoBuff + staffRateBonus + (offeredFeeRatio - 1.0) * 0.8) - difficulty - (effectiveHesitation * 0.5))
        );
        const roll = Math.random();

        // Jika ragu karena pernah gagal bayar DP, artis menuntut DP awal lebih besar
        const dpPercentage = effectiveHesitation > 0 ? Math.min(0.75, 0.30 + effectiveHesitation * 0.4) : 0.30;

        if (bestTalentStaff && roll <= successChance) {
            bestTalentStaff.completedTasks = (bestTalentStaff.completedTasks || 0) + 1;
        }

        return {
            accepted: roll <= successChance,
            successChance: Math.round(successChance * 100),
            effectiveHesitation,
            dpPercentage,
            handledByStaff: bestTalentStaff ? `${bestTalentStaff.name} [${bestTalentStaff.staffTier}]` : 'CEO (Mandiri)'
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

        const ridersDiscount = Math.min(0.45, this.getTotalBuff(state, 'RIDERS_DISCOUNT'));
        const finalCost = Math.round(rider.cost * (1 - ridersDiscount));

        if (agency.cash < finalCost) {
            return { ok: false, message: `Kas agensi tidak mencukupi (Butuh Rp ${finalCost.toLocaleString('id-ID')}).` };
        }

        agency.cash -= finalCost;
        rider.fulfilled = true;
        rider.paidCost = finalCost;
        this.onStateDirty();

        const discountNote = ridersDiscount > 0 ? ` (Hemat ${Math.round(ridersDiscount * 100)}% berkat tim logistik!)` : '';
        return { ok: true, message: `Logistik "${rider.name}" untuk ${contract.artistName} berhasil dipesan${discountNote}` };
    }

    // --- SPONSOR INBOUND (MENGAJUKAN DIRI) VS OUTBOUND (DICARI / PITCHING) ---
    startOutboundSponsorPitch(state, agency, sponsor) {
        if (!sponsor) return { ok: false, message: 'Data sponsor tidak valid.' };
        if ((state.activeSponsorSearches || []).some(s => s.sponsorId === sponsor.id && !s.readyToClaim)) {
            return { ok: false, message: `Tim sedang melakukan pitching ke ${sponsor.name}.` };
        }

        const searchCost = Number(sponsor.search_cost || 5000000);
        if (agency.cash < searchCost) {
            return { ok: false, message: `Kas tidak cukup untuk biaya riset & presentasi proposal (Rp ${searchCost.toLocaleString('id-ID')}).` };
        }

        const bestSponsorStaff = (state.hiredStaff || [])
            .filter(s => s.roleId === 'sponsor_exec')
            .sort((a, b) => (b.baseSuccessRate || 0) - (a.baseSuccessRate || 0))[0];

        const targetTier = sponsor.sponsor_tier === 'SOVEREIGN_TITLE' ? 4 : (sponsor.sponsor_tier === 'MAIN_SPONSOR' ? 3 : 2);
        let successChance = 0.50 + this.getTotalBuff(state, 'SPONSOR_CHANCE');

        if (bestSponsorStaff) {
            const evalRes = this.evaluateStaffTaskSuccess(bestSponsorStaff, targetTier);
            successChance = Math.min(0.96, (evalRes.finalRatePercent / 100) + this.getTotalBuff(state, 'SPONSOR_CHANCE') * 0.5);
        }

        agency.cash -= searchCost;
        const durationDays = Number(sponsor.search_days || 3);

        state.activeSponsorSearches.push({
            sponsorId: sponsor.id,
            sponsorName: sponsor.name,
            finishDay: state.inGameDay + durationDays,
            offerAmount: Number(sponsor.payout || 0),
            successChance: +successChance.toFixed(2),
            handledBy: bestSponsorStaff ? `${bestSponsorStaff.name} [${bestSponsorStaff.staffTier}]` : 'CEO (Mandiri)',
            readyToClaim: false,
            succeeded: false
        });

        this.onStateDirty();
        return {
            ok: true,
            message: `Pitching ke ${sponsor.name} dimulai (${durationDays} hari, peluang sukses ${Math.round(successChance * 100)}%).`
        };
    }

    claimOutboundSponsor(state, agency, sponsorId) {
        const idx = (state.activeSponsorSearches || []).findIndex(s => s.sponsorId === sponsorId && s.readyToClaim);
        if (idx === -1) return { ok: false, message: 'Hasil pitching sponsor belum tersedia.' };

        const search = state.activeSponsorSearches.splice(idx, 1)[0];
        if (!search.succeeded) {
            this.onStateDirty();
            return { ok: false, message: `Penawaran ${search.sponsorName} ditolak pihak brand.` };
        }

        agency.cash += search.offerAmount;
        this.onStateDirty();
        return { ok: true, message: `Dana sponsor ${search.sponsorName} sebesar Rp ${search.offerAmount.toLocaleString('id-ID')} masuk ke kas agensi!` };
    }
}
