import { createClient } from '@supabase/supabase-js';

// Server-only. Bypasses RLS: use only inside admin-checked server actions.
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
