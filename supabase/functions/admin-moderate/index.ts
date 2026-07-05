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
    const { admin_password, action, listing_id, report_id } = await req.json();

    if (!admin_password || !timingSafeEqual(admin_password, ADMIN_PASSWORD)) {
      await new Promise((r) => setTimeout(r, 1000));
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE);

    if (action === 'remove_listing') {
      if (!listing_id) throw new Error('listing_id required');
      const { error } = await supabase
        .from('listings')
        .update({ status: 'removed' })
        .eq('id', listing_id);
      if (error) throw error;
    } else if (action === 'restore_listing') {
      if (!listing_id) throw new Error('listing_id required');
      const { error } = await supabase
        .from('listings')
        .update({ status: 'available' })
        .eq('id', listing_id);
      if (error) throw error;
    } else if (action === 'dismiss_report') {
      if (!report_id) throw new Error('report_id required');
      const { error } = await supabase
        .from('reports')
        .delete()
        .eq('id', report_id);
      if (error) throw error;
    } else {
      throw new Error('Unknown action');
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
