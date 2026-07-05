import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Razorpay server-to-server webhook. Finalizes a subscription even if the
// app died between payment success and the client calling verify-payment.
// Configure in Razorpay dashboard → Webhooks with event `payment.captured`
// and set RAZORPAY_WEBHOOK_SECRET to the webhook's secret.

const PLAN_CONTACTS = { starter: 3, standard: 8, premium: 15, unlimited: 999 };

async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
    if (!secret) return new Response('not configured', { status: 500 });

    const raw = await req.text();
    const sig = req.headers.get('x-razorpay-signature') || '';
    const expected = await hmacSha256Hex(secret, raw);
    if (!timingSafeEqual(expected, sig)) {
      return new Response('invalid signature', { status: 400 });
    }

    const body = JSON.parse(raw);
    if (body.event !== 'payment.captured' && body.event !== 'order.paid') {
      return new Response('ignored', { status: 200 });
    }

    const entity   = body.payload?.payment?.entity || {};
    const orderId  = entity.order_id;
    const paymentId = entity.id;
    if (!orderId) return new Response('no order', { status: 200 });

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL'),
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    );

    const { data: payment } = await supabase
      .from('payments')
      .select('id, user_id, plan, status')
      .eq('razorpay_order_id', orderId)
      .maybeSingle();

    // Unknown order or already finalized (by verify-payment or a prior webhook).
    if (!payment || payment.status === 'paid') {
      return new Response('ok', { status: 200 });
    }

    const { data: marked } = await supabase
      .from('payments')
      .update({ status: 'paid', razorpay_payment_id: paymentId, paid_at: new Date().toISOString() })
      .eq('id', payment.id)
      .eq('status', 'created')
      .select('id');

    if (!marked || marked.length === 0) return new Response('ok', { status: 200 });

    const contactsRemaining = PLAN_CONTACTS[payment.plan] ?? 3;
    const resetDate = new Date();
    resetDate.setDate(resetDate.getDate() + 30);

    await supabase.from('subscriptions').insert({
      user_id: payment.user_id,
      plan: payment.plan,
      contacts_remaining: contactsRemaining,
      reset_date: resetDate.toISOString().split('T')[0],
    });

    return new Response('ok', { status: 200 });
  } catch (err) {
    return new Response('error: ' + (err.message || 'unknown'), { status: 500 });
  }
});
