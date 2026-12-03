import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

function SupabaseService(url, anonKey) {
  this.client = createClient(url, anonKey, {
    db: { schema: 'stagecraft_3d' }
  });
  this.realtimeChannel = null;
}

SupabaseService.prototype.loadAllMasterData = async function () {
  var results = await Promise.all([
    this.client.from('master_venues').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    this.client.from('master_equipment').select('*').eq('is_active', true).order('tier', { ascending: true }),
    this.client.from('master_artists').select('*').eq('is_active', true).order('fee', { ascending: true }),
    this.client.from('master_sponsors').select('*').eq('is_active', true).order('payout', { ascending: true }),
    this.client.from('master_banks').select('*').eq('is_active', true).order('amount', { ascending: true }),
    this.client.from('master_client_proposals').select('*').eq('is_active', true).order('budget_payout', { ascending: true }),
    this.client.from('master_missions').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    this.client.from('master_events').select('*').eq('is_active', true),
    this.client.from('office_tiers').select('*').order('tier', { ascending: true })
  ]);

  for (var i = 0; i < 8; i++) {
    if (results[i].error) {
      throw new Error('Gagal memuat master data tabel ke-' + (i + 1) + ': ' + results[i].error.message);
    }
  }

  var fallbackOfficeTiers = [
    { tier: 1, name: 'Ruko Kecil Pinggir Jalan', ownership_type: 'RENT', purchase_cost: 0, monthly_rent: 7500000, max_furniture_slots: 2, min_reputation: 1.0, allow_custom_theme: false, description: 'Kantor rintisan sederhana. Sewa dipotong otomatis tiap 30 hari.' },
    { tier: 2, name: 'Ruko 2 Lantai Komersial', ownership_type: 'RENT', purchase_cost: 15000000, monthly_rent: 18000000, max_furniture_slots: 4, min_reputation: 1.8, allow_custom_theme: false, description: 'Ruang operasional lebih lega dengan 4 slot fasilitas & furnitur.' },
    { tier: 3, name: 'Rumah Kantor (Rukan) Eksklusif', ownership_type: 'RENT', purchase_cost: 45000000, monthly_rent: 35000000, max_furniture_slots: 6, min_reputation: 2.8, allow_custom_theme: false, description: 'Markas agensi profesional dengan ruang tamu artis & 6 slot fasilitas.' },
    { tier: 4, name: 'Creative Studio & HQ (Milik Sendiri)', ownership_type: 'OWN', purchase_cost: 450000000, monthly_rent: 2500000, max_furniture_slots: 10, min_reputation: 3.8, allow_custom_theme: true, description: 'Gedung studio milik permanen. Bebas modifikasi tema interior & 10 slot fasilitas.' }
  ];

  return {
    venues: results[0].data || [],
    equipment: results[1].data || [],
    artists: results[2].data || [],
    sponsors: results[3].data || [],
    banks: results[4].data || [],
    proposals: results[5].data || [],
    missions: results[6].data || [],
    events: results[7].data || [],
    officeTiers: (!results[8].error && results[8].data && results[8].data.length > 0)
      ? results[8].data
      : fallbackOfficeTiers
  };
};

SupabaseService.prototype.getAgencyByIdentifier = async function (identifier) {
  var clean = String(identifier || '').trim();
  if (!clean) return null;

  var query = this.client.from('promoter_agencies').select('*');
  if (/^\d{6}$/.test(clean)) {
    query = query.eq('uid_code', clean);
  } else {
    query = query.eq('agency_slug', clean.toLowerCase());
  }

  var res = await query.maybeSingle();
  if (res.error) throw res.error;

  if (res.data) {
    var histRes = await this.client
      .from('artist_contract_history')
      .select('*')
      .eq('agency_slug', res.data.agency_slug);

    if (!histRes.error && histRes.data) {
      var historyMap = {};
      for (var i = 0; i < histRes.data.length; i++) {
        var row = histRes.data[i];
        historyMap[row.artist_id] = {
          artistName: row.artist_name,
          defaultCount: row.default_count || 0,
          hesitationLevel: Number(row.hesitation_level || 0),
          lastInteractionDay: row.last_interaction_day || 1
        };
      }
      res.data.artist_history_map = historyMap;
    }
  }

  return res.data;
};

SupabaseService.prototype.saveAgencyProgress = async function (agencySlug, state) {
  if (!agencySlug || !state) return;

  var mgmt = state.management || {};
  var payload = {
    cash: Math.round(state.cash),
    total_net_worth: Math.round(state.totalNetWorth || state.cash),
    reputation: Number(state.reputation.toFixed(2)),
    completed_concerts: state.completedConcerts || 0,
    total_tickets_sold: state.totalTicketsSold || 0,
    office_tier: mgmt.officeTier || 1,
    office_theme: mgmt.officeTheme || 'modern_dark',
    bank_loan_balance: Math.round(mgmt.bankLoanBalance || 0),
    consecutive_negative_rent: mgmt.consecutiveNegativeRent || 0,
    is_bankrupt: Boolean(mgmt.isBankrupt),
    in_game_day: mgmt.inGameDay || 1,
    save_payload: state,
    updated_at: new Date().toISOString()
  };

  var res = await this.client
    .from('promoter_agencies')
    .update(payload)
    .eq('agency_slug', agencySlug);

  if (res.error) {
    console.warn('Cloud sync warning:', res.error.message);
  }

  // Sinkronkan riwayat keraguan / wanprestasi artis jika ada
  var artistHistory = mgmt.artistHistory || {};
  var artistIds = Object.keys(artistHistory);
  if (artistIds.length > 0) {
    var upsertRows = [];
    for (var i = 0; i < artistIds.length; i++) {
      var aId = artistIds[i];
      var item = artistHistory[aId];
      upsertRows.push({
        agency_slug: agencySlug,
        artist_id: aId,
        artist_name: item.artistName || aId,
        default_count: item.defaultCount || 0,
        hesitation_level: Number((item.hesitationLevel || 0).toFixed(2)),
        last_interaction_day: mgmt.inGameDay || 1,
        updated_at: new Date().toISOString()
      });
    }

    var histUpsert = await this.client
      .from('artist_contract_history')
      .upsert(upsertRows, { onConflict: 'agency_slug,artist_id' });

    if (histUpsert.error) {
      console.warn('Artist history sync warning:', histUpsert.error.message);
    }
  }
};

SupabaseService.prototype.createTopupOrder = async function (agencySlug, pkgName, realIdr, rewardCash) {
  var orderId = 'SC3D-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900);
  var qrisString = '00020101021226580014ID.CO.QRIS.WWW0215STAGECRAFT3D0303UMI520479225303360540' + realIdr + '5802ID5912STAGECRAFT3D6008NUSAJAYA62160512' + orderId + '6304ABCD';

  var res = await this.client
    .from('topup_transactions')
    .insert({
      order_id: orderId,
      agency_slug: agencySlug,
      package_name: pkgName,
      real_amount_idr: realIdr,
      game_cash_reward: rewardCash,
      status: 'PENDING',
      qris_payload: qrisString
    })
    .select()
    .single();

  if (res.error) throw res.error;
  return res.data;
};

SupabaseService.prototype.confirmTopupOrder = async function (orderId) {
  var res = await this.client
    .from('topup_transactions')
    .update({ status: 'PAID', paid_at: new Date().toISOString() })
    .eq('order_id', orderId)
    .select()
    .single();

  if (res.error) throw res.error;
  return res.data;
};

SupabaseService.prototype.getLeaderboard = async function () {
  var res = await this.client
    .from('promoter_agencies')
    .select('uid_code, agency_slug, agency_name, founder_name, reputation, completed_concerts, total_tickets_sold, cash, office_tier, is_bankrupt')
    .order('reputation', { ascending: false })
    .order('cash', { ascending: false })
    .limit(15);

  if (res.error) throw res.error;
  return res.data || [];
};

SupabaseService.prototype.subscribeAgencyRealtime = function (agencySlug, onUpdate) {
  if (this.realtimeChannel) {
    this.client.removeChannel(this.realtimeChannel);
  }

  this.realtimeChannel = this.client
    .channel('agency-' + agencySlug)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'stagecraft_3d',
        table: 'promoter_agencies',
        filter: 'agency_slug=eq.' + agencySlug
      },
      function (payload) {
        if (payload && payload.new && typeof onUpdate === 'function') {
          onUpdate(payload.new);
        }
      }
    )
    .subscribe();
};

export { SupabaseService };
