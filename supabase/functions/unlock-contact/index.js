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
    const { buyer_id, breeder_id, listing_id } = await req.json();

    if (!buyer_id || !breeder_id || !listing_id) {
      return Response.json(
        { success: false, error: 'Missing required fields' },
        { status: 400, headers: corsHeaders },
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    const today = new Date().toISOString().split('T')[0];

    const { data: existing } = await supabase
      .from('contacts_unlocked')
      .select('id')
      .eq('buyer_id', buyer_id)
      .eq('breeder_id', breeder_id)
      .maybeSingle();

    if (existing) {
      return Response.json({ success: true }, { headers: corsHeaders });
    }

    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('id, contacts_remaining, reset_date')
      .eq('user_id', buyer_id)
      .gt('contacts_remaining', 0)
      .gte('reset_date', today)
      .order('reset_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subError) {
      return Response.json(
        { success: false, error: subError.message },
        { status: 500, headers: corsHeaders },
      );
    }

    if (!subscription) {
      return Response.json(
        { success: false, error: 'No active subscription with remaining contacts' },
        { status: 403, headers: corsHeaders },
      );
    }

    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({ contacts_remaining: subscription.contacts_remaining - 1 })
      .eq('id', subscription.id);

    if (updateError) {
      return Response.json(
        { success: false, error: updateError.message },
        { status: 500, headers: corsHeaders },
      );
    }

    const { error: insertError } = await supabase.from('contacts_unlocked').insert({
      buyer_id,
      breeder_id,
      listing_id,
      unlocked_at: new Date().toISOString(),
    });

    if (insertError) {
      return Response.json(
        { success: false, error: insertError.message },
        { status: 500, headers: corsHeaders },
      );
    }

    return Response.json({ success: true }, { headers: corsHeaders });
  } catch (err) {
    return Response.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500, headers: corsHeaders },
    );
  }
});
