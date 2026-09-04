import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env/public";

export function createClient() {
  const { supabaseUrl, supabasePublishableKey } =
    getPublicSupabaseEnv();

  return createBrowserClient(
    supabaseUrl,
    supabasePublishableKey
  );
}