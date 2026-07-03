import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const CLOUDINARY_CLOUD_NAME   = Deno.env.get('CLOUDINARY_CLOUD_NAME')!;
const CLOUDINARY_UPLOAD_PRESET = Deno.env.get('CLOUDINARY_UPLOAD_PRESET')!;

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { image, filename } = await req.json();

    if (!image) {
      return new Response(JSON.stringify({ error: 'No image provided' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build multipart form data for Cloudinary
    const formData = new FormData();
    const byteChars  = atob(image);
    const byteArrays = [];
    for (let i = 0; i < byteChars.length; i++) {
      byteArrays.push(byteChars.charCodeAt(i));
    }
    const byteArray = new Uint8Array(byteArrays);
    const blob      = new Blob([byteArray], { type: 'image/jpeg' });

    formData.append('file',          blob, filename || 'upload.jpg');
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder',        'getpet_listings');

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: 'POST', body: formData }
    );

    const cloudData = await cloudRes.json();

    if (cloudData.error) {
      return new Response(JSON.stringify({ error: cloudData.error.message }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ url: cloudData.secure_url }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
