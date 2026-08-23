import { createClient } from '@supabase/supabase-js';
import { env } from '../env.js';

// used only to verify user access tokens (auth.getUser). The backend never queries postgres
// through supabase/PostgREST - all data access goes through the Kysely client in db/client.ts.
export function createSupabaseServerClient() {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
