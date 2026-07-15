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
    const requestUrl =
      input instanceof Request ? input.url : String(input);

    const requestMethod =
      input instanceof Request
        ? input.method
        : init?.method ?? "GET";

    const response = await globalThis.fetch(input, init);

    if (!response.ok) {
      let responseBody = "";

      try {
        responseBody = await response.clone().text();
      } catch {
        responseBody = "Hata cevabı okunamadı.";
      }

      console.error(
        [
          "[Supabase HTTP Hatası]",
          `Method: ${requestMethod}`,
          `Status: ${response.status} ${response.statusText}`,
          `URL: ${requestUrl}`,
          `Body: ${responseBody}`,
        ].join("\n")
      );
    }

    return response;
  },
},
  }
);