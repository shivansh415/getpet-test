import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { buyer_id, breeder_id } = await req.json();

    if (!buyer_id || !breeder_id) {
      return Response.json(
        { error: 'Missing required fields' },
        { status: 400, headers: corsHeaders },
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    const { data: unlock, error: unlockError } = await supabase
      .from('contacts_unlocked')
      .select('id')
      .eq('buyer_id', buyer_id)
      .eq('breeder_id', breeder_id)
      .maybeSingle();

    if (unlockError) {
      return Response.json(
        { error: unlockError.message },
        { status: 500, headers: corsHeaders },
      );
    }

    if (!unlock) {
      return Response.json(
        { error: 'not unlocked' },
        { status: 403, headers: corsHeaders },
      );
    }

    const { data: breeder, error: breederError } = await supabase
      .from('breeders')
      .select('exact_lat, exact_lng')
      .eq('id', breeder_id)
      .single();

    if (breederError || !breeder) {
      return Response.json(
        { error: 'Breeder not found' },
        { status: 404, headers: corsHeaders },
      );
    }

    return Response.json(
      { exact_lat: breeder.exact_lat, exact_lng: breeder.exact_lng },
      { headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      { error: err.message || 'Internal server error' },
      { status: 500, headers: corsHeaders },
    );
  }
});
