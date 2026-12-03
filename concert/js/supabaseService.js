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
    this.localFallbackKey = 'stagecraft_local_agencies_v1';
    this._initClient();
  }

  _initClient() {
    const cfg = typeof window !== 'undefined' ? (window.STAGECRAFT_CONFIG || {}) : {};
    const url = cfg.supabaseUrl || cfg.SUPABASE_URL || '';
    const anonKey = cfg.supabaseAnonKey || cfg.SUPABASE_ANON_KEY || '';

    if (url && anonKey) {
      this.client = createClient(url, anonKey);
