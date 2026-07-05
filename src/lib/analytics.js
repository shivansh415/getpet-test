import { supabase } from './supabase';

// Fire-and-forget product analytics. Never throws, never blocks the UI.
// Events land in the `events` table (write-only for clients) and feed the
// admin stats dashboard + breeder view counts.
export function track(event, properties = {}) {
  (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const userId = data?.session?.user?.id;
      if (!userId) return;
      await supabase.from('events').insert({ user_id: userId, event, properties });
    } catch {
      // analytics must never break the app
    }
  })();
}
