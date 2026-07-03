import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PLAN_CONTACTS = {
  starter:   3,
  standard:  8,
  premium:   15,
  unlimited: 999,
};

async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      plan,
      user_id,
    } = await req.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !plan || !user_id) {
      return Response.json(
        { success: false, error: 'Missing required fields' },
        { status: 400, headers: corsHeaders },
      );
    }

    const contactsRemaining = PLAN_CONTACTS[plan.toLowerCase()];
    if (contactsRemaining === undefined) {
      return Response.json(
        { success: false, error: 'Invalid plan' },
        { status: 400, headers: corsHeaders },
      );
    }

    const razorpaySecret = Deno.env.get('RAZORPAY_SECRET');
    if (!razorpaySecret) {
      return Response.json(
        { success: false, error: 'Payment verification not configured' },
        { status: 500, headers: corsHeaders },
      );
    }

    const expectedSignature = await hmacSha256Hex(
      razorpaySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`,
    );

    if (!timingSafeEqual(expectedSignature, razorpay_signature)) {
      return Response.json(
        { success: false, error: 'Invalid payment signature' },
        { status: 400, headers: corsHeaders },
      );
    }

    const resetDate = new Date();
    resetDate.setDate(resetDate.getDate() + 30);
    const reset_date = resetDate.toISOString().split('T')[0];

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    const { error: insertError } = await supabase.from('subscriptions').insert({
      user_id,
      plan: plan.toLowerCase(),
      contacts_remaining: contactsRemaining,
      reset_date,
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
