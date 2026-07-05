import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ADMIN_PASSWORD   = Deno.env.get('ADMIN_PASSWORD')!;
const SUPABASE_URL     = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const cors = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function timingSafeEqual(a: string, b: string) {
  const enc = new TextEncoder();
  const ab = enc.encode(a), bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let result = 0;
  for (let i = 0; i < ab.length; i++) result |= ab[i] ^ bb[i];
  return result === 0;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const { admin_password } = await req.json();

    if (!admin_password || !timingSafeEqual(admin_password, ADMIN_PASSWORD)) {
      await new Promise((r) => setTimeout(r, 1000));
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE);

    const today   = new Date().toISOString().split('T')[0];
    const dayAgo  = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

    const count = async (table: string, filter?: (q: any) => any) => {
      let q = supabase.from(table).select('*', { count: 'exact', head: true });
      if (filter) q = filter(q);
      const { count: c } = await q;
      return c || 0;
    };

    const [
      totalUsers, buyers, breeders, signups7d,
      listingsAvailable, listingsSold, listingsRemoved,
      pendingVerifications, activeSubs, unlocksTotal, unlocks7d,
      openReports,
    ] = await Promise.all([
      count('users'),
      count('users', (q) => q.eq('role', 'buyer')),
      count('users', (q) => q.eq('role', 'breeder')),
      count('users', (q) => q.gte('created_at', weekAgo)),
      count('listings', (q) => q.eq('status', 'available')),
      count('listings', (q) => q.eq('status', 'sold')),
      count('listings', (q) => q.eq('status', 'removed')),
      count('verification_requests', (q) => q.eq('status', 'pending')),
      count('subscriptions', (q) => q.gte('reset_date', today)),
      count('contacts_unlocked'),
      count('contacts_unlocked', (q) => q.gte('unlocked_at', weekAgo)),
      count('reports'),
    ]);

    // Revenue = sum of paid payments (paise → rupees)
    const { data: paid } = await supabase
      .from('payments')
      .select('amount')
      .eq('status', 'paid');
    const revenue = Math.round((paid || []).reduce((s, p) => s + (p.amount || 0), 0) / 100);

    // Daily active users = distinct users with events in the last 24h
    const { data: recentEvents } = await supabase
      .from('events')
      .select('user_id')
      .gte('created_at', dayAgo)
      .limit(10000);
    const dau = new Set((recentEvents || []).map((e) => e.user_id).filter(Boolean)).size;

    const { count: events7d } = await supabase
      .from('events')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', weekAgo);

    return new Response(JSON.stringify({
      stats: {
        total_users: totalUsers,
        buyers,
        breeders,
        signups_7d: signups7d,
        dau,
        listings_available: listingsAvailable,
        listings_sold: listingsSold,
        listings_removed: listingsRemoved,
        pending_verifications: pendingVerifications,
        active_subscriptions: activeSubs,
        unlocks_total: unlocksTotal,
        unlocks_7d: unlocks7d,
        open_reports: openReports,
        revenue_inr: revenue,
        events_7d: events7d || 0,
      },
    }), {
      status: 200, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
