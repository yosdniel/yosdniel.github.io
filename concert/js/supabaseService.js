import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const FALLBACK_VENUES = [
  {
    id: 'ven_ruko_stage',
    name: 'Hall Komunitas & Indoor Stage',
    city: 'Medan',
    capacity: 350,
    rental_cost: 3000000,
    min_reputation: 1.0,
    is_indoor: true,
    description: 'Ruang pertunjukan indoor kompak untuk konser intim dan showcase perdana.'
  },
  {
    id: 'ven_arena_kota',
    name: 'GOR & Arena Kota',
    city: 'Jakarta',
    capacity: 3500,
    rental_cost: 28000000,
    min_reputation: 2.0,
    is_indoor: true,
    description: 'Arena indoor skala menengah dengan kapasitas penonton ribuan.'
  },
  {
    id: 'ven_stadion_utama',
    name: 'Stadion Utama Garuda Raya',
    city: 'Jakarta',
    capacity: 75000,
    rental_cost: 250000000,
    min_reputation: 4.0,
    is_indoor: false,
    description: 'Stadion megah berkapasitas puluhan ribu untuk konser berskala nasional dan tur besar.'
  }
];

const FALLBACK_EQUIPMENT = [
  { id: 'eq_stage_basic', name: 'Modular Pro Stage', category: 'STAGE', tier_label: 'PRO', cost: 12000000, hype_bonus: 0.06, min_reputation: 1.0 },
  { id: 'eq_sound_line', name: 'Line Array Sound Rig', category: 'SOUND', tier_label: 'PRO', cost: 15000000, hype_bonus: 0.08, min_reputation: 1.0 },
  { id: 'eq_light_beam', name: 'Moving Head Beam Matrix', category: 'LIGHTING', tier_label: 'PRO', cost: 14000000, hype_bonus: 0.08, min_reputation: 1.5 },
  { id: 'eq_fx_pyro', name: 'Pyro & Cryo Laser FX', category: 'FX', tier_label: 'ULTRA', cost: 25000000, hype_bonus: 0.12, min_reputation: 2.0 }
];

// Kategori di database bisa ditulis beragam ("Audio", "Lampu", "Stage", dst.), samakan ke 4 kategori game
const EQUIPMENT_PATTERNS = [
  ['FX', /fx|effect|efek|pyro|laser|cryo|confetti|kembang api/],
  ['LIGHTING', /light|lamp|cahaya/],
  ['SOUND', /sound|audio|suara|speaker|line.?array/],
  ['STAGE', /stage|panggung|rigging|truss/]
];

function matchCategory(...values) {
  for (const value of values) {
    const text = String(value || '').toLowerCase();
    const found = EQUIPMENT_PATTERNS.find(([, pattern]) => pattern.test(text));
    if (found) return found[0];
  }
  return null;
}

export function normalizeEquipment(rows) {
  const list = (rows || []).filter((row) => row.is_active !== false).map((row) => ({
    ...row,
    name: row.name ?? row.equipment_name ?? 'Peralatan',
    category: matchCategory(row.category ?? row.equipment_type ?? row.type, row.id, row.name ?? row.equipment_name),
    tier_label: row.tier_label ?? (row.tier != null ? `TIER ${row.tier}` : 'PRO'),
    cost: Number(row.cost ?? row.price ?? row.rental_cost) || 0,
    // Terima 0.08 maupun 8 sebagai bonus 8%
    hype_bonus: Number(row.hype_bonus) > 1 ? Number(row.hype_bonus) / 100 : Number(row.hype_bonus) || 0,
    min_reputation: Number(row.min_reputation) || 1
  })).filter((row) => row.category && row.cost > 0);
  // Kategori yang kosong diisi data bawaan agar selalu bisa dipilih
  FALLBACK_EQUIPMENT.forEach((item) => {
    if (!list.some((row) => row.category === item.category)) list.push(item);
  });
  return list.sort((a, b) => a.cost - b.cost);
}

const FALLBACK_ARTISTS = [
  {
    id: 'art_senja_akustik',
    name: 'Senja & Nada',
    genre: 'Indie Pop',
    origin: 'LOKAL',
    tier_label: 'RISING',
    popularity: 42,
    fee: 18000000,
    crew_count: 6,
    min_reputation: 1.0,
    sponsor_multiplier: 1.0,
    bonus_reputation: 0.05,
    backstory: 'Duo akustik-pop dengan basis pendengar setia di kota-kota besar.'
  },
  {
    id: 'art_koma_elektro',
    name: 'KOMA // SYNTH',
    genre: 'Synthwave / Alt',
    origin: 'LOKAL',
    tier_label: 'HEADLINER',
    popularity: 76,
    fee: 85000000,
    crew_count: 14,
    min_reputation: 2.2,
    sponsor_multiplier: 1.25,
    bonus_reputation: 0.12,
    backstory: 'Penampil panggung utama dengan visual elektronik dan crowd tinggi.'
  },
  {
    id: 'art_aether_mythic',
    name: 'AETHERIA',
    genre: 'Symphonic Pop',
    origin: 'INTERNATIONAL',
    tier_label: 'MYTHIC ELUSIVE',
    popularity: 96,
    fee: 450000000,
    crew_count: 35,
    min_reputation: 4.0,
    sponsor_multiplier: 1.75,
    bonus_reputation: 0.25,
    backstory: 'Headliner kelas dunia yang menarik perhatian sponsor utama berskala besar.'
  }
];

const FALLBACK_SPONSORS = [
  {
    id: 'sp_kopi_pagi',
    name: 'Kopi Pagi Nusantara',
    category: 'Beverage',
    sponsor_tier: 'SUPPORTING',
    acquisition_type: 'INBOUND',
    payout: 12000000,
    min_reputation: 1.0,
    min_hype: 10,
    requires_mythic_artist: false
  },
  {
    id: 'sp_telco_pulse',
    name: 'PulseNet 5G',
    category: 'Telecommunication',
    sponsor_tier: 'MAIN_SPONSOR',
    acquisition_type: 'OUTBOUND',
    payout: 65000000,
    search_cost: 5000000,
    search_days: 3,
    min_reputation: 2.0,
    min_hype: 35,
    requires_mythic_artist: false
  },
  {
    id: 'sp_sovereign_bank',
    name: 'Bank Sovereign Prima',
    category: 'Financial',
    sponsor_tier: 'SOVEREIGN_TITLE',
    acquisition_type: 'OUTBOUND',
    payout: 300000000,
    search_cost: 20000000,
    search_days: 4,
    min_reputation: 3.8,
    min_hype: 60,
    requires_mythic_artist: true
  }
];

const FALLBACK_PROPOSALS = [
  {
    id: 'prop_city_showcase',
    event_name: 'City Sounds Showcase',
    client_name: 'Komunitas Kreatif Kota',
    brief: 'Selenggarakan konser pembuka yang tertib dengan target tiket terjangkau.',
    req_min_tickets: 120,
    days_to_prepare: 10,
    min_reputation: 1.0,
    down_payment: 8000000,
    budget_payout: 24000000
  },
  {
    id: 'prop_grand_festival',
    event_name: 'Grand Horizon Live',
    client_name: 'Horizon Media Group',
    brief: 'Produksi konser berstandar tinggi dengan tata cahaya dan promosi kuat.',
    req_min_tickets: 1200,
    days_to_prepare: 14,
    min_reputation: 2.2,
    down_payment: 45000000,
    budget_payout: 140000000
  }
];

const FALLBACK_MISSIONS = [
  {
    id: 'mis_first_100_tix',
    title: 'Penonton Perdana 100 Tiket',
    description: 'Jual minimal 100 tiket pada sesi konser aktif.',
    target_type: 'TICKETS_SOLD',
    target_value: 100,
    reward_cash: 10000000,
    reward_reputation: 0.2
  },
  {
    id: 'mis_hype_50',
    title: 'Buzzer & Hype 50%',
    description: 'Naikkan tingkat hype konser hingga mencapai minimal 50%.',
    target_type: 'HYPE',
    target_value: 50,
    reward_cash: 15000000,
    reward_reputation: 0.25
  },
  {
    id: 'mis_rep_25',
    title: 'Promotor Diperhitungkan',
    description: 'Capai reputasi agensi minimal ★ 2.50.',
    target_type: 'REPUTATION',
    target_value: 2.5,
    reward_cash: 35000000,
    reward_reputation: 0.3
  }
];

const FALLBACK_EVENTS = [
  {
    id: 'ev_viral_clip',
    event_scope: 'DAILY',
    event_type: 'POSITIVE',
    title: 'Cuplikan Latihan Viral',
    description: 'Video persiapan panggung mendapat respons hangat di media sosial.',
    hype_delta: 8,
    cash_delta: 0,
    ticket_demand_multiplier: 1.25
  },
  {
    id: 'ev_rain_rumor',
    event_scope: 'DAILY',
    event_type: 'NEGATIVE',
    title: 'Isu Cuaca Kurang Menentu',
    description: 'Sebagian calon penonton menunda pembelian tiket karena prakiraan cuaca.',
    hype_delta: -5,
    cash_delta: 0,
    ticket_demand_multiplier: 0.85
  },
  {
    id: 'inc_mic_feedback',
    event_scope: 'LIVE_INCIDENT',
    title: 'Gangguan Sinyal Monitor Panggung',
    description: 'Tim teknis mendeteksi interferensi nirkabel sesaat sebelum lagu utama.',
    mitigation_cost: 5000000,
    euphoria_bonus: 10
  }
];

const FALLBACK_OFFICE_TIERS = [
  { tier: 1, name: 'Tier 1 • Ruko Kecil Pinggir Jalan', max_staff_capacity: 1, max_furniture_slots: 2, min_reputation: 1.0, upgrade_cost: 0 },
  { tier: 2, name: 'Tier 2 • Kantor Agensi Menengah', max_staff_capacity: 3, max_furniture_slots: 3, min_reputation: 1.8, upgrade_cost: 45000000 },
  { tier: 3, name: 'Tier 3 • Studio Produksi & War-Room', max_staff_capacity: 5, max_furniture_slots: 4, min_reputation: 3.0, upgrade_cost: 125000000 },
  { tier: 4, name: 'Tier 4 • Penthouse Promotor Nasional', max_staff_capacity: 8, max_furniture_slots: 5, min_reputation: 4.0, upgrade_cost: 300000000 }
];

const FALLBACK_STAFF_CANDIDATES = [
  {
    id: 'stf_nadia_mkt',
    name: 'Nadia Pratiwi',
    role_title: 'Marketing & Ticketing Lead',
    role_code: 'MARKETING',
    skill_level: 2,
    monthly_salary: 4500000,
    hiring_fee: 6000000,
    bio: 'Mempercepat penjualan tiket harian dan kampanye promosi digital.'
  },
  {
    id: 'stf_bagas_prod',
    name: 'Bagas Wijaya',
    role_title: 'Stage & Production Director',
    role_code: 'PRODUCTION',
    skill_level: 2,
    monthly_salary: 6000000,
    hiring_fee: 8500000,
    bio: 'Menekan biaya peralatan produksi serta meningkatkan kualitas show & mitigasi insiden.'
  },
  {
    id: 'stf_clarissa_talent',
    name: 'Clarissa Tan',
    role_title: 'Talent & Sponsor Liaison',
    role_code: 'TALENT_MANAGER',
    skill_level: 3,
    monthly_salary: 7500000,
    hiring_fee: 11000000,
    bio: 'Meningkatkan peluang deal saat negosiasi kontrak artis dan pitching sponsor.'
  }
];

export class SupabaseService {
  constructor() {
    this.client = null;
    this.schema = 'stagecraft_3d';
    this.localFallbackKey = 'stagecraft_local_agencies_v1';
    this._memoryAgencies = {};
    this._initClient();
  }

  _initClient() {
    const cfg = typeof window !== 'undefined' ? (window.STAGECRAFT_CONFIG || {}) : {};
    const url = cfg.supabaseUrl || cfg.SUPABASE_URL || '';
    const anonKey = cfg.supabaseAnonKey || cfg.SUPABASE_ANON_KEY || '';

    if (url && anonKey) {
      this.client = createClient(url, anonKey, {
        db: { schema: this.schema }
      });
    }
  }

  _readLocalAgencies() {
    try {
      const raw = localStorage.getItem(this.localFallbackKey);
      if (raw) {
        this._memoryAgencies = JSON.parse(raw);
      }
    } catch (_) {}
    return this._memoryAgencies;
  }

  _writeLocalAgencies(map) {
    this._memoryAgencies = map;
    try {
      localStorage.setItem(this.localFallbackKey, JSON.stringify(map));
    } catch (_) {}
  }

  _normalizeSlug(name = '') {
    return String(name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'agensi-eo';
  }

  async getMasterData() {
    const fallback = {
      venues: FALLBACK_VENUES,
      equipment: FALLBACK_EQUIPMENT,
      artists: FALLBACK_ARTISTS,
      sponsors: FALLBACK_SPONSORS,
      proposals: FALLBACK_PROPOSALS,
      missions: FALLBACK_MISSIONS,
      events: FALLBACK_EVENTS,
      officeTiers: FALLBACK_OFFICE_TIERS,
      staffCandidates: FALLBACK_STAFF_CANDIDATES
    };

    if (!this.client) return fallback;

    try {
      const [
        venuesRes,
        eqRes,
        artistsRes,
        sponsorsRes,
        proposalsRes,
        missionsRes,
        eventsRes,
        tiersRes,
        staffRes
      ] = await Promise.all([
        this.client.from('master_venues').select('*'),
        this.client.from('master_equipment').select('*'),
        this.client.from('master_artists').select('*'),
        this.client.from('master_sponsors').select('*'),
        this.client.from('master_client_proposals').select('*'),
        this.client.from('master_missions').select('*'),
        this.client.from('master_events').select('*'),
        this.client.from('office_tiers').select('*'),
        this.client.from('master_staff_candidates').select('*')
      ]);

      return {
        venues: (venuesRes.data && venuesRes.data.length > 0) ? venuesRes.data : FALLBACK_VENUES,
        equipment: normalizeEquipment(eqRes.data),
        artists: (artistsRes.data && artistsRes.data.length > 0) ? artistsRes.data : FALLBACK_ARTISTS,
        sponsors: (sponsorsRes.data && sponsorsRes.data.length > 0) ? sponsorsRes.data : FALLBACK_SPONSORS,
        proposals: (proposalsRes.data && proposalsRes.data.length > 0) ? proposalsRes.data : FALLBACK_PROPOSALS,
        missions: (missionsRes.data && missionsRes.data.length > 0) ? missionsRes.data : FALLBACK_MISSIONS,
        events: (eventsRes.data && eventsRes.data.length > 0) ? eventsRes.data : FALLBACK_EVENTS,
        officeTiers: (tiersRes.data && tiersRes.data.length > 0) ? tiersRes.data : FALLBACK_OFFICE_TIERS,
        staffCandidates: (staffRes.data && staffRes.data.length > 0) ? staffRes.data : FALLBACK_STAFF_CANDIDATES
      };
    } catch (_) {
      return fallback;
    }
  }

  async getAgencyBySlug(agencySlug) {
    const cleanSlug = this._normalizeSlug(agencySlug);
    const localMap = this._readLocalAgencies();

    if (this.client) {
      try {
        const { data, error } = await this.client
          .from('promoter_agencies')
          .select('*')
          .eq('agency_slug', cleanSlug)
          .maybeSingle();

        if (!error && data) {
          localMap[cleanSlug] = data;
          this._writeLocalAgencies(localMap);
          return data;
        }
      } catch (_) {}
    }

    return localMap[cleanSlug] || null;
  }

  async createAgency(agencyName, founderName) {
    const baseSlug = this._normalizeSlug(agencyName);
    const uidCode = String(Math.floor(100000 + Math.random() * 900000));
    const agencySlug = baseSlug + '-' + uidCode.slice(-3);

    const record = {
      agency_slug: agencySlug,
      agency_name: String(agencyName || 'Agensi EO').trim(),
      founder_name: String(founderName || 'Founder').trim(),
      uid_code: uidCode,
      portal_domain: baseSlug + '.minduniverse.id',
      cash: 25000000,
      total_net_worth: 25000000,
      reputation: 1.0,
      in_game_day: 1,
      day_progress: 0,
      office_tier: 1,
      office_theme: 'modern_dark',
      furniture_layout: [],
      bank_loan_balance: 0,
      consecutive_deficits: 0,
      last_billing_day: 0,
      saved_game_state: null,
      updated_at: new Date().toISOString()
    };

    const localMap = this._readLocalAgencies();
    localMap[agencySlug] = record;
    this._writeLocalAgencies(localMap);

    if (this.client) {
      try {
        const { data, error } = await this.client
          .from('promoter_agencies')
          .insert([record])
          .select()
          .maybeSingle();

        if (!error && data) {
          localMap[agencySlug] = data;
          this._writeLocalAgencies(localMap);
          return data;
        }
      } catch (_) {}
    }

    return record;
  }

  async saveAgencyState(agencySlug, patch = {}) {
    const cleanSlug = this._normalizeSlug(agencySlug);
    const localMap = this._readLocalAgencies();
    const existing = localMap[cleanSlug] || { agency_slug: cleanSlug };

    const merged = Object.assign({}, existing, patch, {
      updated_at: new Date().toISOString()
    });

    localMap[cleanSlug] = merged;
    this._writeLocalAgencies(localMap);

    if (this.client) {
      try {
        await this.client
          .from('promoter_agencies')
          .update(merged)
          .eq('agency_slug', cleanSlug);
      } catch (_) {}
    }

    return merged;
  }

  async getAgencyStaff(agencySlug) {
    const cleanSlug = this._normalizeSlug(agencySlug);
    const localMap = this._readLocalAgencies();
    const localStaff = (localMap[cleanSlug] && Array.isArray(localMap[cleanSlug].hired_staff_cache))
      ? localMap[cleanSlug].hired_staff_cache
      : [];

    if (!this.client) return localStaff;

    try {
      const { data, error } = await this.client
        .from('agency_staff')
        .select('*')
        .eq('agency_slug', cleanSlug);

      if (!error && Array.isArray(data)) {
        return data.map((row) => ({
          candidateId: row.candidate_id,
          name: row.name,
          roleTitle: row.role_title,
          roleCode: row.role_code,
          skillLevel: row.skill_level,
          monthlySalary: row.monthly_salary,
          hiredDay: row.hired_day
        }));
      }
    } catch (_) {}

    return localStaff;
  }

  async hireAgencyStaff(agencySlug, candidate, hiredDay = 1) {
    const cleanSlug = this._normalizeSlug(agencySlug);
    const localMap = this._readLocalAgencies();
    const agencyRec = localMap[cleanSlug] || { agency_slug: cleanSlug };
    const list = Array.isArray(agencyRec.hired_staff_cache) ? agencyRec.hired_staff_cache : [];

    const entry = {
      candidateId: candidate.id,
      name: candidate.name,
      roleTitle: candidate.role_title,
      roleCode: candidate.role_code,
      skillLevel: Number(candidate.skill_level) || 1,
      monthlySalary: Number(candidate.monthly_salary) || 0,
      hiredDay
    };

    const nextList = list.filter((x) => x.candidateId !== candidate.id).concat([entry]);
    agencyRec.hired_staff_cache = nextList;
    localMap[cleanSlug] = agencyRec;
    this._writeLocalAgencies(localMap);

    if (this.client) {
      try {
        await this.client.from('agency_staff').upsert([{
          agency_slug: cleanSlug,
          candidate_id: candidate.id,
          name: candidate.name,
          role_title: candidate.role_title,
          role_code: candidate.role_code,
          skill_level: Number(candidate.skill_level) || 1,
          monthly_salary: Number(candidate.monthly_salary) || 0,
          hired_day: hiredDay
        }]);
      } catch (_) {}
    }
  }

  async dismissAgencyStaff(agencySlug, candidateId) {
    const cleanSlug = this._normalizeSlug(agencySlug);
    const localMap = this._readLocalAgencies();
    const agencyRec = localMap[cleanSlug] || { agency_slug: cleanSlug };
    const list = Array.isArray(agencyRec.hired_staff_cache) ? agencyRec.hired_staff_cache : [];
    agencyRec.hired_staff_cache = list.filter((x) => x.candidateId !== candidateId);
    localMap[cleanSlug] = agencyRec;
    this._writeLocalAgencies(localMap);

    if (this.client) {
      try {
        await this.client
          .from('agency_staff')
          .delete()
          .eq('agency_slug', cleanSlug)
          .eq('candidate_id', candidateId);
      } catch (_) {}
    }
  }

  async createTopupOrder(agencySlug, packageName, amountIdr, rewardCash) {
    const orderId = 'QRIS-SC-' + Date.now().toString(36).toUpperCase();
    const order = {
      order_id: orderId,
      agency_slug: this._normalizeSlug(agencySlug),
      package_name: packageName,
      amount_idr: amountIdr,
      reward_cash: rewardCash,
      status: 'PENDING',
      created_at: new Date().toISOString()
    };

    if (this.client) {
      try {
        await this.client.from('topup_transactions').insert([order]);
      } catch (_) {}
    }

    return order;
  }

  async confirmTopupOrder(orderId) {
    if (this.client && orderId) {
      try {
        await this.client
          .from('topup_transactions')
          .update({ status: 'PAID', paid_at: new Date().toISOString() })
          .eq('order_id', orderId);
      } catch (_) {}
    }
    return true;
  }

  async getLeaderboard() {
    const localMap = this._readLocalAgencies();
    const localRows = Object.values(localMap);

    if (this.client) {
      try {
        const { data, error } = await this.client
          .from('promoter_agencies')
          .select('agency_name, uid_code, reputation, cash, total_net_worth')
          .order('reputation', { ascending: false })
          .order('cash', { ascending: false })
          .limit(15);

        if (!error && Array.isArray(data) && data.length > 0) {
          return data;
        }
      } catch (_) {}
    }

    return localRows
      .sort((a, b) => (Number(b.reputation) || 1) - (Number(a.reputation) || 1) || (Number(b.cash) || 0) - (Number(a.cash) || 0))
      .slice(0, 15);
  }
}
