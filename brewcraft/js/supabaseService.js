// Penyimpanan: localStorage (slot) dengan sinkronisasi opsional ke Supabase. Kunci dibaca dari konfigurasi runtime
import { GAME } from './gameData.js?v=2';

const SCHEMA = 'brewcraft_3d';

export class SupabaseService {
  constructor() {
    this.client = null;
    this.ns = GAME.ns;
    this.userId = null;
  }

  async init() {
    const cfg = window.BREWCRAFT_CONFIG || {};
    const url = cfg.supabaseUrl || '';
    const key = cfg.supabaseAnonKey || '';
    this.userId = this._sessionUser();
    if (!url || !key) return false;
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
      this.client = mod.createClient(url, key, { db: { schema: SCHEMA }, auth: { persistSession: false } });
      return Boolean(this.client);
    } catch (e) {
      console.warn('[BrewCraft] Supabase tidak tersedia, memakai penyimpanan lokal:', e);
      return false;
    }
  }

  // Menautkan ke akun situs bila ada sesi (cookie mindhub_session berisi id akun)
  _sessionUser() {
    try {
      const m = document.cookie.match(/(?:^|;\s*)mindhub_session=([^;]+)/);
      if (!m) return null;
      const v = JSON.parse(decodeURIComponent(m[1]));
      return v && v.id != null ? v.id : null;
    } catch (_) { return null; }
  }

  _k(slot) { return `${this.ns}save_${slot}`; }

  listLocal() {
    const out = [];
    for (let i = 1; i <= 3; i++) {
      try {
        const raw = localStorage.getItem(this._k(i));
        if (raw) {
          const s = JSON.parse(raw);
          out.push({ slot: i, shop: s.shop, day: s.day, cash: s.cash, rep: s.rep, at: s.savedAt || 0 });
        }
      } catch (_) { /* abaikan */ }
    }
    return out;
  }

  saveLocal(slot, state) {
    try {
      localStorage.setItem(this._k(slot), JSON.stringify({ ...state, savedAt: Date.now() }));
      return true;
    } catch (_) { return false; }
  }

  loadLocal(slot) {
    try { const raw = localStorage.getItem(this._k(slot)); return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
  }

  deleteLocal(slot) { try { localStorage.removeItem(this._k(slot)); } catch (_) { /* abaikan */ } }

  slug(state) {
    if (!state.slug) state.slug = String(state.shop).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) + '-' + Math.random().toString(36).slice(2, 5);
    return state.slug;
  }

  async saveCloud(slot, state, netWorth) {
    if (!this.client) return false;
    try {
      const row = {
        shop_slug: this.slug(state), slot, shop_name: state.shop, game_day: state.day, cash: Math.round(state.cash), total_net_worth: netWorth, reputation: state.rep,
        shop_tier: state.tier, interior_theme: state.theme.id, difficulty: state.difficulty, scenario: state.scenario.id, layout: state.layout, state, updated_at: new Date().toISOString()
      };
      if (this.userId != null) row.user_id = this.userId;
      const { error } = await this.client.from('brewcraft_saves').upsert(row, { onConflict: 'shop_slug' });
      return !error;
    } catch (_) { return false; }
  }

  async loadCloud(slug) {
    if (!this.client) return null;
    try {
      const { data } = await this.client.from('brewcraft_saves').select('state').eq('shop_slug', slug).maybeSingle();
      return data ? data.state : null;
    } catch (_) { return null; }
  }

  async logDay(state, log) {
    if (!this.client) return;
    try {
      await this.client.from('brewcraft_daily_logs').upsert({ shop_slug: this.slug(state), game_day: log.day, revenue: log.revenue, expenses: log.expenses, net_profit: log.net, customers: log.served, rating: log.rating, log }, { onConflict: 'shop_slug,game_day' });
    } catch (_) { /* abaikan */ }
  }

  async submitScore(state, netWorth) {
    if (!this.client) return false;
    try {
      const { error } = await this.client.from('brewcraft_leaderboard').upsert({ shop_slug: this.slug(state), shop_name: state.shop, net_worth: netWorth, reputation: state.rep, game_day: state.day, scenario: state.scenario.id, updated_at: new Date().toISOString() }, { onConflict: 'shop_slug' });
      return !error;
    } catch (_) { return false; }
  }

  async leaderboard() {
    if (!this.client) return null;
    try {
      const { data } = await this.client.from('brewcraft_leaderboard').select('shop_name,net_worth,reputation,game_day').order('net_worth', { ascending: false }).limit(10);
      return data || [];
    } catch (_) { return null; }
  }
}
