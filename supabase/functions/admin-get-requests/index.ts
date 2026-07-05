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
    const { admin_password, status = 'pending' } = await req.json();

    if (!admin_password || !timingSafeEqual(admin_password, ADMIN_PASSWORD)) {
      await new Promise((r) => setTimeout(r, 1000)); // slow brute force attempts
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    // Use service role to bypass RLS
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE);

    const { data, error } = await supabase
      .from('verification_requests')
      .select(`
        id, breeder_id, documents, status, submitted_at, reviewed_at,
        breeders ( name, city, member_since, verified )
      `)
      .eq('status', status)
      .order('submitted_at', { ascending: false });

    if (error) throw error;

    // Documents live in a private bucket as storage paths — sign them for viewing.
    // (Old records may hold full URLs; pass those through untouched.)
    const requests = await Promise.all((data || []).map(async (reqRow) => {
      const docs = await Promise.all((reqRow.documents || []).map(async (doc: string) => {
        if (doc.startsWith('http')) return doc;
        const { data: signed } = await supabase.storage
          .from('verification-docs')
          .createSignedUrl(doc, 3600);
        return signed?.signedUrl || doc;
      }));
      return { ...reqRow, documents: docs };
    }));

    return new Response(JSON.stringify({ requests }), {
      status: 200, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
