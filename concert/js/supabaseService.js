import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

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
    this.client.from('master_events').select('*').eq('is_active', true)
  ]);

  for (var i = 0; i < results.length; i++) {
    if (results[i].error) {
      throw new Error('Gagal memuat master data tabel ke-' + (i + 1) + ': ' + results[i].error.message);
    }
  }

  return {
    venues: results[0].data || [],
    equipment: results[1].data || [],
    artists: results[2].data || [],
    sponsors: results[3].data || [],
    banks: results[4].data || [],
    proposals: results[5].data || [],
    missions: results[6].data || [],
    events: results[7].data || []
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
  return res.data;
};

SupabaseService.prototype.saveAgencyProgress = async function (agencySlug, state) {
  if (!agencySlug || !state) return;

  var payload = {
    cash: Math.round(state.cash),
    total_net_worth: Math.round(state.totalNetWorth || state.cash),
    reputation: Number(state.reputation.toFixed(2)),
    completed_concerts: state.completedConcerts || 0,
    total_tickets_sold: state.totalTicketsSold || 0,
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
    .select('uid_code, agency_slug, agency_name, founder_name, reputation, completed_concerts, total_tickets_sold, cash')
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
