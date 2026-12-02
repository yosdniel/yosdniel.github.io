import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

let supabaseClient = null;

export class SupabaseService {
  static async init() {
    if (supabaseClient) return supabaseClient;

    try {
      const response = await fetch('/api/concert-config');
      if (!response.ok) throw new Error('Gagal memuat konfigurasi /api/concert-config');
      const { supabaseUrl, supabaseAnonKey } = await response.json();

      supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
        db: { schema: 'stagecraft_3d' }
      });
      return supabaseClient;
    } catch (err) {
      console.warn('Mode Offline / LocalStorage aktif:', err.message);
      return null;
    }
  }

  static generateUidCode() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  static generateSlug(agencyName) {
    return (agencyName || 'agensi')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  // Simpan progres ke Supabase (schema: stagecraft_3d) + LocalStorage
  static async saveProgress(gameState) {
    const agency = gameState.agency;
    if (!agency) return { success: false };

    if (!agency.uidCode) agency.uidCode = this.generateUidCode();
    if (!agency.agencySlug) agency.agencySlug = this.generateSlug(agency.agencyName);

    localStorage.setItem('stagecraft_3d_save', JSON.stringify(gameState));

    const sb = await this.init();
    if (!sb) return { success: false, offline: true };

    const { data, error } = await sb
      .from('promoter_agencies')
      .upsert(
        {
          uid_code: agency.uidCode,
          agency_slug: agency.agencySlug,
          founder_name: agency.founderName,
          agency_name: agency.agencyName,
          portal_domain: agency.portalDomain,
          background_id: agency.backgroundId || 'bg_indie',
          cash: Math.round(agency.cash),
          total_net_worth: Math.round(agency.totalNetWorth || agency.cash),
          reputation: Number(agency.reputation.toFixed(2)),
          completed_concerts: agency.completedConcerts || 0,
          total_tickets_sold: agency.totalTicketsSold || 0,
          portal_level: agency.portalLevel || 0,
          save_payload: gameState,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'agency_slug' }
      )
      .select()
      .single();

    if (error) {
      console.warn('Supabase upsert warning:', error.message);
      return { success: false, error };
    }
    return { success: true, data };
  }

  // Muat save dari Supabase berdasarkan slug atau UID 6-digit
  static async loadAgencyByIdentifier(identifier) {
    const sb = await this.init();
    if (!sb) return null;

    const clean = identifier.trim().toLowerCase();
    const { data, error } = await sb
      .from('promoter_agencies')
      .select('*')
      .or(`agency_slug.eq.${clean},uid_code.eq.${clean}`)
      .maybeSingle();

    if (error || !data) return null;
    return data.save_payload;
  }

  // Catat Riwayat Konser Selesai
  static async recordConcertHistory(agencySlug, concertSummary) {
    const sb = await this.init();
    if (!sb) return;

    await sb.from('concert_history').insert({
      agency_slug: agencySlug,
      event_name: concertSummary.eventName,
      event_mode: concertSummary.eventMode,
      venue_name: concertSummary.venueName,
      days_duration: concertSummary.daysDuration || 1,
      lineup_summary: concertSummary.lineupSummary || [],
      sponsors_used: concertSummary.sponsorsUsed || [],
      tickets_sold: concertSummary.ticketsSold,
      venue_capacity: concertSummary.venueCapacity,
      gross_revenue: Math.round(concertSummary.grossRevenue),
      net_profit: Math.round(concertSummary.netProfit),
      concert_rating: Number(concertSummary.concertRating.toFixed(1))
    });
  }

  // Proses Top-Up / Donasi QRIS
  static async recordTopUpTransaction({ agencySlug, donorName, realAmountIdr, ingameCashGranted, message }) {
    const sb = await this.init();
    if (!sb) return { success: false };

    const refCode = `QRIS-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const { error } = await sb.from('cash_transactions').insert({
      reference_code: refCode,
      agency_slug: agencySlug,
      tx_type: 'TOPUP_QRIS',
      sender_name: donorName || 'Supporter',
      real_amount_idr: realAmountIdr,
      ingame_cash_granted: ingameCashGranted,
      message: message || 'Dukungan pengembangan StageCraft 3D',
      status: 'PAID'
    });

    return { success: !error, refCode, error };
  }

  // Panggil PostgreSQL RPC Aman untuk Admin Give Cash
  static async adminGiveCash({ adminSecret, targetSlug, amount, note }) {
    const sb = await this.init();
    if (!sb) return { success: false, message: 'Koneksi Supabase tidak tersedia.' };

    const { data, error } = await sb.rpc('execute_admin_give_cash', {
      p_admin_secret: adminSecret,
      p_target_slug: targetSlug,
      p_amount: Number(amount),
      p_note: note || 'Suntikan dana kas dari Admin'
    });

    if (error) {
      return { success: false, message: `RPC Error: ${error.message}` };
    }
    return data;
  }

  // Ambil Top 20 Leaderboard Global
  static async fetchLeaderboard() {
    const sb = await this.init();
    if (!sb) return [];

    const { data, error } = await sb
      .from('v_global_leaderboard')
      .select('*')
      .limit(20);

    if (error) {
      console.warn('Gagal memuat leaderboard:', error.message);
      return [];
    }
    return data || [];
  }

  // Realtime Listener untuk menerima kiriman Give Cash Admin seketika
  static async subscribeRealtimeCash(agencySlug, onTransactionCallback) {
    const sb = await this.init();
    if (!sb) return null;

    return sb
      .channel(`sc3d_tx_${agencySlug}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'stagecraft_3d',
          table: 'cash_transactions',
          filter: `agency_slug=eq.${agencySlug}`
        },
        (payload) => {
          if (onTransactionCallback) onTransactionCallback(payload.new);
        }
      )
      .subscribe();
  }
}
