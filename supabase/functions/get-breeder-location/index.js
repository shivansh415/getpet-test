import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Returns the breeder's paywalled contact details (phone + exact location)
// only if the calling user has unlocked this breeder.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    // Identity comes from the caller's JWT — never from the request body.
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData?.user) {
      return Response.json({ error: 'Not signed in' }, { status: 401, headers: corsHeaders });
    }
    const buyer_id = userData.user.id;

    const { breeder_id } = await req.json();
    if (!breeder_id) {
      return Response.json(
        { error: 'Missing required fields' },
        { status: 400, headers: corsHeaders },
      );
    }

    const { data: unlock, error: unlockError } = await supabase
      .from('contacts_unlocked')
      .select('id')
      .eq('buyer_id', buyer_id)
      .eq('breeder_id', breeder_id)
      .maybeSingle();

    if (unlockError) {
      return Response.json({ error: unlockError.message }, { status: 500, headers: corsHeaders });
    }

    if (!unlock) {
      return Response.json({ error: 'not unlocked' }, { status: 403, headers: corsHeaders });
    }

    const { data: breeder, error: breederError } = await supabase
      .from('breeders')
      .select('exact_lat, exact_lng, city, user_id')
      .eq('id', breeder_id)
      .single();

    if (breederError || !breeder) {
      return Response.json({ error: 'Breeder not found' }, { status: 404, headers: corsHeaders });
    }

    let phone = null;
    if (breeder.user_id) {
      const { data: owner } = await supabase
        .from('users')
        .select('phone')
        .eq('id', breeder.user_id)
        .maybeSingle();
      phone = owner?.phone || null;
    }

    return Response.json(
      {
        phone,
        city: breeder.city,
        exact_lat: breeder.exact_lat,
        exact_lng: breeder.exact_lng,
      },
      { headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      { error: err.message || 'Internal server error' },
      { status: 500, headers: corsHeaders },
    );
  }
});
