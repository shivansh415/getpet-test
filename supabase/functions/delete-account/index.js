import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Deletes the calling user's account and all their data (GDPR / Play Store
// "delete account" requirement). Identity comes from the JWT.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: userData, error: authError } = await admin.auth.getUser(token);
    if (authError || !userData?.user) {
      return Response.json({ success: false, error: 'Not signed in' }, { status: 401, headers: corsHeaders });
    }
    const uid = userData.user.id;

    // Breeder + listing ids owned by this user (for cross-referenced rows).
    const { data: breeders } = await admin.from('breeders').select('id').eq('user_id', uid);
    const breederIds = (breeders || []).map((b) => b.id);

    let listingIds = [];
    if (breederIds.length) {
      const { data: listings } = await admin.from('listings').select('id').in('breeder_id', breederIds);
      listingIds = (listings || []).map((l) => l.id);
    }

    const orFilter = (col, ids) => ids.length ? `${col}.in.(${ids.join(',')})` : null;

    // Delete dependents first, then owners. Ignore individual errors so one
    // empty table doesn't abort the wipe.
    const del = async (table, apply) => { try { await apply(admin.from(table).delete()); } catch (_) {} };

    // reviews: as buyer or about my breeder profile
    await del('reviews', (q) => {
      let f = `buyer_id.eq.${uid}`;
      const b = orFilter('breeder_id', breederIds);
      return (b ? q.or(`${f},${b}`) : q.eq('buyer_id', uid));
    });
    // contacts_unlocked: as buyer or about my breeder profile
    await del('contacts_unlocked', (q) => {
      const b = orFilter('breeder_id', breederIds);
      return (b ? q.or(`buyer_id.eq.${uid},${b}`) : q.eq('buyer_id', uid));
    });
    // reports: filed by me or against my listings
    await del('reports', (q) => {
      const l = orFilter('listing_id', listingIds);
      return (l ? q.or(`reporter_id.eq.${uid},${l}`) : q.eq('reporter_id', uid));
    });
    // favorites: mine or pointing at my listings
    await del('favorites', (q) => {
      const l = orFilter('listing_id', listingIds);
      return (l ? q.or(`user_id.eq.${uid},${l}`) : q.eq('user_id', uid));
    });
    if (breederIds.length) {
      await del('verification_requests', (q) => q.in('breeder_id', breederIds));
      await del('listings', (q) => q.in('breeder_id', breederIds));
    }
    await del('subscriptions', (q) => q.eq('user_id', uid));
    await del('payments', (q) => q.eq('user_id', uid));
    await del('events', (q) => q.eq('user_id', uid));
    await del('breeders', (q) => q.eq('user_id', uid));
    await del('users', (q) => q.eq('id', uid));

    // Finally remove the auth user.
    const { error: delErr } = await admin.auth.admin.deleteUser(uid);
    if (delErr) throw delErr;

    return Response.json({ success: true }, { headers: corsHeaders });
  } catch (err) {
    return Response.json({ success: false, error: err.message || 'Internal error' }, { status: 500, headers: corsHeaders });
  }
});
