import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const DEFAULT_MASTER_FALLBACK = {
  venues: [
    {
      id: 'ven_ruko_stage',
      name: 'Hall Komunitas & Indoor Stage',
      city: 'Jakarta',
      capacity: 350,
      rental_cost: 3000000,
      min_reputation: 1.0,
      is_indoor: true,
      description: 'Ruang pertunjukan indoor ringkas untuk konser intim dan debut promotor.'
    },
    {
      id: 'ven_arena_indo',
      name: 'Tennis Indoor & Convention Hall',
      city: 'Jakarta',
      capacity: 3500,
      rental_cost: 28000000,
      min_reputation: 1.6,
      is_indoor: true,
      description: 'Venue indoor berkapasitas menengah dengan akustik terukur.'
    },
    {
      id: 'ven_stadion_utama',
      name: 'Stadion Utama Garuda Raya',
      city: 'Jakarta',
      capacity: 75000,
      rental_cost: 165000000,
      min_reputation: 3.0,
      is_indoor: false,
      description: 'Stadion megah berskala festival & tur konser akbar.'
    }
  ],
  equipment: [
    { id: 'eq_sound_std', name: 'Line Array Sound Pro', category: 'SOUND', tier_label: 'PRO', cost: 6000000, hype_bonus: 0.08, min_reputation: 1.0 },
    { id: 'eq_light_std', name: 'Moving Head & Truss Rig', category: 'LIGHTING', tier_label: 'PRO', cost: 5500000, hype_bonus: 0.08, min_reputation: 1.0 },
    { id: 'eq_stage_std', name: 'Modular Concert Stage', category: 'STAGE', tier_label: 'PRO', cost: 7000000, hype_bonus: 0.10, min_reputation: 1.0 },
    { id: 'eq_fx_std', name: 'Cryo & Pyro FX Pack', category: 'FX', tier_label: 'PRO', cost: 5000000, hype_bonus: 0.09, min_reputation: 1.2 }
  ],
  artists: [
    {
      id: 'art_senja_indie',
      name: 'Senja & Kawan',
      genre: 'Indie Pop',
      tier_label: 'LOKAL',
      origin: 'LOCAL',
      fee: 8500000,
      crew_count: 6,
      popularity: 38,
      min_reputation: 1.0,
      sponsor_multiplier: 1.0,
      bonus_reputation: 0.05,
      bio: 'Grup pop alternatif dengan basis pendengar loyal di kota-kota besar.',
      riders: ['2x Vocal Wireless & 4x Floor Monitor', 'Kopi Arabika & Buah Segar Backstage']
    },
    {
      id: 'art_nala_elektro',
      name: 'Nala Nova',
      genre: 'Synth Wave / Pop',
      tier_label: 'NASIONAL',
      origin: 'LOCAL',
      fee: 24000000,
      crew_count: 10,
      popularity: 64,
      min_reputation: 1.5,
      sponsor_multiplier: 1.15,
      bonus_reputation: 0.10,
      bio: 'Solois elektro-pop dengan visual panggung energik.',
      riders: ['DJ Booth & Dual Synth Rack', 'Private Green Room + Catering Khusus']
    },
    {
      id: 'art_kuro_world',
      name: 'Kuroshiro Collective',
      genre: 'Alternative Rock',
      tier_label: 'INTERNASIONAL',
      origin: 'INTERNATIONAL',
      fee: 95000000,
      crew_count: 18,
      popularity: 88,
      min_reputation: 2.8,
      sponsor_multiplier: 1.35,
      bonus_reputation: 0.20,
      bio: 'Band tur internasional dengan standar produksi panggung ketat.',
      riders: ['Full Backline Tour Spec + IEM System', 'Transportasi MPV VIP & Security Dedicated']
    }
  ],
  sponsors: [
    {
      id: 'sp_kopi_kota',
      name: 'Kopi Kota Roastery',
      category: 'F&B / Beverage',
      sponsor_tier: 'SUPPORTING',
      acquisition_type: 'INBOUND',
      payout: 7500000,
      min_reputation: 1.0,
      min_hype: 10
    },
    {
      id: 'sp_pay_qris',
      name: 'NexaPay Digital Wallet',
      category: 'Fintech',
      sponsor_tier: 'MAIN_SPONSOR',
      acquisition_type: 'INBOUND',
      payout: 28000000,
      min_reputation: 1.6,
      min_hype: 30
    },
    {
      id: 'sp_sovereign_telco',
      name: 'Garuda5G Hypernet',
      category: 'Telecommunications',
      sponsor_tier: 'SOVEREIGN_TITLE',
      acquisition_type: 'OUTBOUND',
      payout: 120000000,
      search_cost: 12000000,
      search_days: 3,
      min_reputation: 2.5,
      min_hype: 50,
      requires_mythic_artist: false
    }
  ],
  proposals: [
    {
      id: 'prop_campus_fest',
      event_name: 'Urban Sound Showcase',
      client_name: 'Komunitas Musik Nusantara',
      down_payment: 5000000,
      budget_payout: 16000000,
      days_to_prepare: 10,
      req_min_tickets: 120,
      min_reputation: 1.0,
      brief: 'Selenggarakan pertunjukan musik terukur dengan penjualan minimal 120 tiket.'
    },
    {
      id: 'prop_city_night',
      event_name: 'Metropolitan Live Night',
      client_name: 'Konsorsium Hiburan Kota',
      down_payment: 18000000,
      budget_payout: 55000000,
      days_to_prepare: 14,
      req_min_tickets: 900,
      min_reputation: 1.7,
      brief: 'Produksi konser berskala menengah dengan target minimal 900 tiket terjual.'
    }
  ],
  missions: [
    {
      id: 'mis_first_ticket',
      title: 'Penjualan Perdana',
      description: 'Jual minimal 50 tiket untuk konser yang sedang dipersiapkan.',
      target_type: 'TICKETS_SOLD',
      target_value: 50,
      reward_cash: 4000000,
      reward_reputation: 0.10
    },
    {
      id: 'mis_hype_40',
      title: 'Demam Konser',
      description: 'Dorong tingkat Hype acara hingga mencapai minimal 40%.',
      target_type: 'HYPE',
      target_value: 40,
      reward_cash: 6000000,
      reward_reputation: 0.15
    }
  ],
  events: [
    {
      id: 'ev_viral_clip',
      event_scope: 'DAILY',
      event_type: 'POSITIVE',
      title: 'Cuplikan Rehearsal Viral!',
      description: 'Video latihan artis menyebar luas di media sosial dan meningkatkan antusiasme penonton.',
      hype_delta: 8,
      cash_delta: 0,
      ticket_demand_multiplier: 1.25
    },
    {
      id: 'ev_rain_forecast',
      event_scope: 'DAILY',
      event_type: 'NEGATIVE',
      title: 'Prakiraan Cuaca Kurang Menentu',
      description: 'Pembeli tiket sedikit menahan transaksi sambil memantau kesiapan venue.',
      hype_delta: -4,
      cash_delta: 0,
      ticket_demand_multiplier: 0.85
    },
    {
      id: 'inc_audio_hum',
      event_scope: 'LIVE_INCIDENT',
      title: 'Gangguan Sinyal Mixer FOH',
      description: 'Terjadi dengung kecil pada kanal utama saat pergantian lagu.',
      mitigation_cost: 3000000,
      euphoria_bonus: 10
    }
  ],
  officeTiers: [
    {
      tier: 1,
      name: 'Tier 1 • Ruko Kecil Pinggir Jalan',
      upgrade_cost: 0,
      min_reputation: 1.0,
      max_staff_capacity: 1,
      max_furniture_slots: 2,
      description: 'Kantor rintisan sederhana untuk memulai negosiasi awal dan administrasi.'
    },
    {
      tier: 2,
      name: 'Tier 2 • Studio Kreatif Komersial',
      upgrade_cost: 22000000,
      min_reputation: 1.5,
      max_staff_capacity: 3,
      max_furniture_slots: 4,
      description: 'Ruang kerja terstruktur dengan kapasitas kru lebih luas dan slot furnitur tambahan.'
    },
    {
      tier: 3,
      name: 'Tier 3 • Kantor Agensi Menengah',
      upgrade_cost: 65000000,
      min_reputation: 2.3,
      max_staff_capacity: 5,
      max_furniture_slots: 6,
      description: 'Markas operasional multi-divisi untuk menangani artis nasional & sponsor besar.'
    },
    {
      tier: 4,
      name: 'Tier 4 • Penthouse Promotor elit',
      upgrade_cost: 145000000,
      min_reputation: 3.2,
      max_staff_capacity: 8,
      max_furniture_slots: 8,
      description: 'Kantor eksekutif dengan kustomisasi penuh tema studio 3D dan kapasitas maksimal.'
    }
  ],
  staffCandidates: [
    {
      id: 'stf_ar_1',
      name: 'Raka Pratama',
      role_code: 'ARTIST_RELATIONS',
      role_title: 'Artist Relations Lead',
      skill_level: 1,
      monthly_salary: 2200000,
      hiring_fee: 3500000,
      buff_type: 'NEGOTIATION_CHANCE',
      buff_value: 0.08,
      bio: 'Berpengalaman mengurus jadwal dan negosiasi fee band independen.'
    },
    {
      id: 'stf_sp_1',
      name: 'Nadya Kusuma',
      role_code: 'SPONSOR_SALES',
      role_title: 'Partnership & Sponsor Manager',
      skill_level: 2,
      monthly_salary: 3500000,
      hiring_fee: 5500000,
      buff_type: 'SPONSOR_BONUS',
      buff_value: 0.12,
      bio: 'Ahli menyusun deck proposal sponsor brand FMCG & gaya hidup.'
    },
    {
      id: 'stf_mk_1',
      name: 'Bima Wijaya',
      role_code: 'MARKETING_HYPE',
      role_title: 'Digital Hype Strategist',
      skill_level: 2,
      monthly_salary: 3000000,
      hiring_fee: 5000000,
      buff_type: 'HYPE_GAIN',
      buff_value: 0.14,
      bio: 'Mengelola kampanye media sosial dan konversi penjualan tiket online.'
    },
    {
      id: 'stf_pr_1',
      name: 'Dimas Setiawan',
      role_code: 'PRODUCTION_TECH',
      role_title: 'Technical Production Supervisor',
      skill_level: 3,
      monthly_salary: 4500000,
      hiring_fee: 7500000,
      buff_type: 'PRODUCTION_DISCOUNT',
      buff_value: 0.10,
      bio: 'Menekan biaya produksi panggung dan riders teknis secara efisien.'
    }
  ]
};

export function SupabaseService() {
  const cfg = typeof window !== 'undefined' && window.STAGECRAFT_CONFIG ? window.STAGECRAFT_CONFIG : {};
  const url = cfg.SUPABASE_URL || cfg.supabaseUrl || '';
  const key = cfg.SUPABASE_ANON_KEY || cfg.supabaseAnonKey || '';

  if (!url || !key) {
    throw new Error('Konfigurasi Supabase belum tersedia (SUPABASE_URL / SUPABASE_ANON_KEY kosong).');
  }

  this.client = createClient(url, key, {
    db: { schema: 'stagecraft_3d' }
  });
}

SupabaseService.prototype._safeSelect = async function (table, orderCol = null, ascending = true) {
  try {
    let q = this.client.from(table).select('*');
    if (orderCol) {
      q = q.order(orderCol, { ascending });
    }
    const { data, error } = await q;
    if (error) {
      console.warn(`[SupabaseService] Tabel ${table} tidak tersedia atau error:`, error.message);
      return null;
    }
    return Array.isArray(data) ? data : null;
  } catch (err) {
    console.warn(`[SupabaseService] Exception saat membaca ${table}:`, err.message);
    return null;
  }
};

SupabaseService.prototype.getMasterData = async function () {
  const [
    venues,
    equipment,
    artists,
    sponsors,
    proposals,
    missions,
    events,
    officeTiers,
    staffCandidates
  ] = await Promise.all([
    this._safeSelect('master_venues', 'capacity', true),
    this._safeSelect('master_equipment', 'cost', true),
    this._safeSelect('master_artists', 'popularity', true),
    this._safeSelect('master_sponsors', 'payout', true),
    this._safeSelect('master_proposals', 'down_payment', true),
    this._safeSelect('master_missions', 'reward_cash', true),
    this._safeSelect('master_events', null, true),
    this._safeSelect('master_office_tiers', 'tier', true),
    this._safeSelect('master_staff_candidates', 'skill_level', true)
  ]);

  return {
    venues: venues && venues.length ? venues : DEFAULT_MASTER_FALLBACK.venues,
    equipment: equipment && equipment.length ? equipment : DEFAULT_MASTER_FALLBACK.equipment,
    artists: artists && artists.length ? artists : DEFAULT_MASTER_FALLBACK.artists,
    sponsors: sponsors && sponsors.length ? sponsors : DEFAULT_MASTER_FALLBACK.sponsors,
    proposals: proposals && proposals.length ? proposals : DEFAULT_MASTER_FALLBACK.proposals,
    missions: missions && missions.length ? missions : DEFAULT_MASTER_FALLBACK.missions,
    events: events && events.length ? events : DEFAULT_MASTER_FALLBACK.events,
    officeTiers: officeTiers && officeTiers.length ? officeTiers : DEFAULT_MASTER_FALLBACK.officeTiers,
    staffCandidates: staffCandidates && staffCandidates.length ? staffCandidates : DEFAULT_MASTER_FALLBACK.staffCandidates
  };
};

SupabaseService.prototype.getAgencyBySlug = async function (slug) {
  if (!slug) return null;
  const { data, error } = await this.client
    .from('promoter_agencies')
    .select('*')
    .eq('agency_slug', slug)
    .maybeSingle();

  if (error) {
    console.warn('[SupabaseService] getAgencyBySlug error:', error.message);
    return null;
  }
  return data || null;
};

SupabaseService.prototype.getAgencyByIdentifier = async function (identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return null;

  const { data: byUid, error: errUid } = await this.client
    .from('promoter_agencies')
    .select('*')
    .eq('uid_code', clean)
    .maybeSingle();

  if (!errUid && byUid) return byUid;

  const { data: bySlug, error: errSlug } = await this.client
    .from('promoter_agencies')
    .select('*')
    .eq('agency_slug', clean.toLowerCase())
    .maybeSingle();

  if (!errSlug && bySlug) return bySlug;

  return null;
};

SupabaseService.prototype.getAgencyStaff = async function (agencySlug) {
  if (!agencySlug) return [];
  try {
    const { data, error } = await this.client
      .from('agency_staff')
      .select('*')
      .eq('agency_slug', agencySlug);

    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      candidateId: row.candidate_id || row.id,
      name: row.name,
      roleCode: row.role_code,
      roleTitle: row.role_title,
      skillLevel: Number(row.skill_level) || 1,
      monthlySalary: Number(row.monthly_salary) || 0,
      buffType: row.buff_type,
      buffValue: Number(row.buff_value) || 0,
      hiredDay: Number(row.hired_day) || 1
    }));
  } catch (_) {
    return [];
  }
};

SupabaseService.prototype.hireAgencyStaff = async function (agencySlug, candidateObj, hiredDay = 1) {
  if (!agencySlug || !candidateObj) return null;
  try {
    const { data, error } = await this.client
      .from('agency_staff')
      .insert({
        agency_slug: agencySlug,
        candidate_id: candidateObj.id,
        name: candidateObj.name,
        role_code: candidateObj.role_code,
        role_title: candidateObj.role_title,
        skill_level: Number(candidateObj.skill_level) || 1,
        monthly_salary: Number(candidateObj.monthly_salary) || 0,
        buff_type: candidateObj.buff_type,
        buff_value: Number(candidateObj.buff_value) || 0,
        hired_day: Number(hiredDay) || 1
      })
      .select()
      .maybeSingle();

    if (error) return null;
    return data;
  } catch (_) {
    return null;
  }
};

SupabaseService.prototype.dismissAgencyStaff = async function (agencySlug, candidateId) {
  if (!agencySlug || !candidateId) return false;
  try {
    const { error } = await this.client
      .from('agency_staff')
      .delete()
      .eq('agency_slug', agencySlug)
      .eq('candidate_id', candidateId);
    return !error;
  } catch (_) {
    return false;
  }
};

SupabaseService.prototype.saveAgencyState = async function (agencySlug, payload) {
  if (!agencySlug || !payload) return false;
  const { error } = await this.client
    .from('promoter_agencies')
    .update(payload)
    .eq('agency_slug', agencySlug);

  if (error) {
    console.warn('[SupabaseService] saveAgencyState error:', error.message);
    return false;
  }
  return true;
};

SupabaseService.prototype.getLeaderboard = async function () {
  const { data, error } = await this.client
    .from('promoter_agencies')
    .select('uid_code, agency_name, founder_name, cash, total_net_worth, reputation, role')
    .order('reputation', { ascending: false })
    .order('total_net_worth', { ascending: false })
    .limit(15);

  if (error) return [];
  return Array.isArray(data) ? data : [];
};

SupabaseService.prototype.createTopupOrder = async function (agencySlug, packageName, idrAmount, gameRewardCash) {
  const orderId = 'QRIS-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);
  try {
    const { data, error } = await this.client
      .from('topup_orders')
      .insert({
        order_id: orderId,
        agency_slug: agencySlug,
        package_name: packageName,
        idr_amount: Number(idrAmount),
        game_reward_cash: Number(gameRewardCash),
        status: 'PENDING'
      })
      .select()
      .maybeSingle();

    if (!error && data) return data;
  } catch (_) {
    // Fallback lokal jika tabel topup_orders belum dimigrasikan
  }

  return {
    order_id: orderId,
    agency_slug: agencySlug,
    package_name: packageName,
    idr_amount: Number(idrAmount),
    game_reward_cash: Number(gameRewardCash),
    status: 'PENDING'
  };
};

SupabaseService.prototype.confirmTopupOrder = async function (orderId) {
  if (!orderId) return false;
  try {
    const { error } = await this.client
      .from('topup_orders')
      .update({ status: 'PAID' })
      .eq('order_id', orderId);
    return !error;
  } catch (_) {
    return true;
  }
};
