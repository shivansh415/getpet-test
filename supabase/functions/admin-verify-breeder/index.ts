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

    // If approving, set breeder.verified = true
    if (action === 'approve') {
      const { error: breederErr } = await supabase
        .from('breeders')
        .update({ verified: true })
        .eq('id', breeder_id);

      if (breederErr) throw breederErr;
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
