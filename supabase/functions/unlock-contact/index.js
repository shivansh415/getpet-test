import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sendPush(supabase, userIds, title, body, data = {}) {
  try {
    const { data: tokens } = await supabase.from('push_tokens').select('token').in('user_id', userIds);
    const messages = (tokens || []).map((t) => ({ to: t.token, title, body, data, sound: 'default' }));
    if (messages.length === 0) return;
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (_) { /* push is best-effort */ }
}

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
      return Response.json(
        { success: false, error: 'Not signed in' },
        { status: 401, headers: corsHeaders },
      );
    }
    const buyer_id = userData.user.id;

    const { breeder_id, listing_id } = await req.json();
    if (!breeder_id || !listing_id) {
      return Response.json(
        { success: false, error: 'Missing required fields' },
        { status: 400, headers: corsHeaders },
      );
    }

    const today = new Date().toISOString().split('T')[0];

    const { data: existing } = await supabase
      .from('contacts_unlocked')
      .select('id')
      .eq('buyer_id', buyer_id)
      .eq('breeder_id', breeder_id)
      .maybeSingle();

    if (existing) {
      return Response.json({ success: true, already_unlocked: true }, { headers: corsHeaders });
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

    // Atomic decrement — the gt() guard prevents double-spending on parallel calls.
    const { data: updated, error: updateError } = await supabase
      .from('subscriptions')
      .update({ contacts_remaining: subscription.contacts_remaining - 1 })
      .eq('id', subscription.id)
      .eq('contacts_remaining', subscription.contacts_remaining)
      .select('id');

    if (updateError || !updated || updated.length === 0) {
      return Response.json(
        { success: false, error: 'Could not reserve a contact. Please try again.' },
        { status: 409, headers: corsHeaders },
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

    // Notify the breeder that a buyer unlocked their contact.
    const { data: breeder } = await supabase
      .from('breeders').select('user_id').eq('id', breeder_id).maybeSingle();
    if (breeder?.user_id) {
      await sendPush(supabase, [breeder.user_id], 'New buyer unlocked your contact 🔓',
        'A buyer just unlocked your contact on GetPet. They may reach out soon.',
        { type: 'unlock' });
    }

    return Response.json(
      { success: true, contacts_remaining: subscription.contacts_remaining - 1 },
      { headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500, headers: corsHeaders },
    );
  }
});
