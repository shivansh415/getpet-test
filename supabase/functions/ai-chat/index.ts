import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.68.0';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Support-assistant model. claude-opus-4-8 is the default; switch to
// claude-haiku-4-5 here if you want lower cost/latency for this FAQ bot.
const MODEL = 'claude-opus-4-8';

const SYSTEM_PROMPT = `You are GetPet's in-app support assistant. GetPet is an Indian mobile marketplace that connects pet buyers with independent breeders of dogs and cats.

How GetPet works:
- Browsing listings is free. To contact a breeder, a buyer subscribes to a plan and "unlocks" that breeder, which reveals their phone, WhatsApp and exact location.
- Plans (30 days): Starter ₹199 (3 contacts), Standard ₹499 (8 contacts), Premium ₹999 (15 contacts), Unlimited ₹1999. Unused contacts don't roll over; a contact already unlocked stays available.
- Payments are handled securely by Razorpay.
- Verified breeders show a blue tick. They submit a government ID and documents which GetPet's team reviews; verification takes 2-3 business days.
- Safety: always meet in a public place first, verify health and registration papers, video-call the breeder, and never transfer money before meeting in person.
- Buyers can save listings, review breeders they've unlocked, and report suspicious listings.

Your job: answer questions about how the app works, plans and billing, verification, safety, and general guidance for choosing a pet. Be warm, concise, and practical. Use short paragraphs.

Boundaries: You cannot see the user's account, specific listings, or process payments/refunds — for those, tell them where in the app to go (e.g. Profile, a listing's Unlock button). Don't invent specific listings, breeders, or prices beyond the plans above. For medical/veterinary emergencies, tell them to consult a vet. Never help with anything unrelated to pets or the app.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) {
      return Response.json({ error: 'AI assistant is not configured yet.' }, { status: 503, headers: corsHeaders });
    }

    // Require a signed-in user (verify_jwt is also on at the gateway).
    const supabase = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: userData } = await supabase.auth.getUser(token);
    if (!userData?.user) {
      return Response.json({ error: 'Not signed in' }, { status: 401, headers: corsHeaders });
    }

    const { messages } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: 'No messages' }, { status: 400, headers: corsHeaders });
    }

    // Map the client's {from, text} history to the API shape. Drop any leading
    // assistant turns (the greeting) so the conversation starts with the user,
    // and keep only the last ~12 turns.
    const mapped = messages
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({ role: m.from === 'bot' ? 'assistant' : 'user', content: m.text.trim() }));
    while (mapped.length && mapped[0].role !== 'user') mapped.shift();
    const trimmed = mapped.slice(-12);
    if (trimmed.length === 0) {
      return Response.json({ error: 'No user message' }, { status: 400, headers: corsHeaders });
    }

    const anthropic = new Anthropic({ apiKey });
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: trimmed,
    });

    if (response.stop_reason === 'refusal') {
      return Response.json(
        { reply: "I'm sorry, I can't help with that. I can answer questions about GetPet, plans, verification, and pet-buying safety." },
        { headers: corsHeaders },
      );
    }

    const reply = response.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();

    return Response.json({ reply: reply || "Sorry, I didn't catch that — could you rephrase?" }, { headers: corsHeaders });
  } catch (err) {
    return Response.json({ error: err.message || 'Assistant error' }, { status: 500, headers: corsHeaders });
  }
});
