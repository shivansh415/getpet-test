import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Plan prices in paise — the server is the only source of truth for amounts.
const PLAN_PRICES = {
  starter:   19900,
  standard:  49900,
  premium:   99900,
  unlimited: 199900,
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData?.user) {
      return Response.json(
        { success: false, error: 'Not signed in' },
        { status: 401, headers: corsHeaders },
      );
    }
    const user = userData.user;

    const { plan } = await req.json();
    const amount = PLAN_PRICES[(plan || '').toLowerCase()];
    if (!amount) {
      return Response.json(
        { success: false, error: 'Invalid plan' },
        { status: 400, headers: corsHeaders },
      );
    }

    const keyId  = Deno.env.get('RAZORPAY_KEY_ID');
    const secret = Deno.env.get('RAZORPAY_SECRET');
    if (!keyId || !secret) {
      return Response.json(
        { success: false, error: 'Payments not configured' },
        { status: 500, headers: corsHeaders },
      );
    }

    const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(`${keyId}:${secret}`),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount,
        currency: 'INR',
        receipt: `gp_${Date.now()}`,
        notes: { user_id: user.id, plan: plan.toLowerCase() },
      }),
    });

    const order = await orderRes.json();
    if (!orderRes.ok || order.error) {
      return Response.json(
        { success: false, error: order.error?.description || 'Could not create payment order' },
        { status: 502, headers: corsHeaders },
      );
    }

    const { error: insertError } = await supabase.from('payments').insert({
      user_id: user.id,
      plan: plan.toLowerCase(),
      amount,
      razorpay_order_id: order.id,
      status: 'created',
    });

    if (insertError) {
      return Response.json(
        { success: false, error: insertError.message },
        { status: 500, headers: corsHeaders },
      );
    }

    return Response.json(
      { success: true, order_id: order.id, amount, currency: 'INR', key_id: keyId },
      { headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500, headers: corsHeaders },
    );
  }
});
