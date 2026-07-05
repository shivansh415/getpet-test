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
    const { admin_password, breeder_id, request_id, action = 'approve' } = await req.json();

    if (!admin_password || !timingSafeEqual(admin_password, ADMIN_PASSWORD)) {
      await new Promise((r) => setTimeout(r, 1000));
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const supabase  = createClient(SUPABASE_URL, SUPABASE_SERVICE);
    const newStatus = action === 'approve' ? 'approved' : 'rejected';

    // Update the verification request status
    const { error: reqErr } = await supabase
      .from('verification_requests')
      .update({ status: newStatus, reviewed_at: new Date().toISOString() })
      .eq('id', request_id);

    if (reqErr) throw reqErr;

    // If approving, set breeder.verified = true and notify the breeder.
    if (action === 'approve') {
      const { error: breederErr } = await supabase
        .from('breeders')
        .update({ verified: true })
        .eq('id', breeder_id);

      if (breederErr) throw breederErr;

      try {
        const { data: breeder } = await supabase
          .from('breeders').select('user_id').eq('id', breeder_id).maybeSingle();
        if (breeder?.user_id) {
          const { data: tokens } = await supabase
            .from('push_tokens').select('token').eq('user_id', breeder.user_id);
          const messages = (tokens || []).map((t: { token: string }) => ({
            to: t.token, sound: 'default',
            title: 'You are verified! ✓',
            body: 'Your GetPet breeder profile is now verified. Your listings show the blue tick.',
            data: { type: 'verified' },
          }));
          if (messages.length) {
            await fetch('https://exp.host/--/api/v2/push/send', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(messages),
            });
          }
        }
      } catch (_) { /* push is best-effort */ }
    }

    return new Response(JSON.stringify({ success: true, status: newStatus }), {
      status: 200, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
