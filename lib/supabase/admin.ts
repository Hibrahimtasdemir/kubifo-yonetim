import "server-only";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY?.trim();

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL tanımlı değil.");
}

if (!supabaseSecretKey) {
  throw new Error("SUPABASE_SECRET_KEY tanımlı değil.");
}

function getRequestMethod(
  input: RequestInfo | URL,
  init?: RequestInit
) {
  if (input instanceof Request) {
    return input.method;
  }

  return init?.method ?? "GET";
}

function getSafeRequestPath(input: RequestInfo | URL) {
  const requestUrl =
    input instanceof Request
      ? input.url
      : input instanceof URL
        ? input.toString()
        : String(input);

  try {
    return new URL(requestUrl).pathname;
  } catch {
    return "[unavailable]";
  }
}

export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseSecretKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },

    global: {
      fetch: async (input, init) => {
        const response = await globalThis.fetch(input, init);

        if (!response.ok) {
          console.error("[Supabase HTTP Hatası]", {
            method: getRequestMethod(input, init),
            status: response.status,
            statusText: response.statusText,
            path: getSafeRequestPath(input),
          });
        }

        return response;
      },
    },
  }
);