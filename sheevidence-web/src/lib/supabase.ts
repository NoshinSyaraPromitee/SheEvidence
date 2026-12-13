import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, USE_MOCK } from "./config";

// Captured before Supabase reads (and clears) the address, so the reset page can tell an expired link.
export const START_URL_PARAMS = window.location.hash + window.location.search;

export const supabase: SupabaseClient | null = USE_MOCK
  ? null
  : createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, storage: window.sessionStorage },
    });

export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}