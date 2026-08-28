/**
 * Client-safe environment helpers.
 *
 * IMPORTANT:
 * Only NEXT_PUBLIC_* values may be exposed from this module.
 * Never add server secrets here.
 */

function requirePublicEnv(
  value: string | undefined,
  name:
    | "NEXT_PUBLIC_SUPABASE_URL"
    | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
) {
  const normalizedValue = value?.trim();

  if (!normalizedValue) {
    throw new Error(`[KUBIFO Config] ${name} tanımlı değil.`);
  }

  return normalizedValue;
}

export function getPublicSupabaseEnv() {
  return {
    supabaseUrl: requirePublicEnv(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      "NEXT_PUBLIC_SUPABASE_URL",
    ),
    supabasePublishableKey: requirePublicEnv(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ),
  };
}

export function getPublicVapidKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";
}
