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

console.log(
  "[Supabase] Kullanılan proje URL'si:",
  JSON.stringify(supabaseUrl)
);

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

        console.log("[Supabase] Gönderilen istek:", requestUrl);

        return fetch(input, init);
      },
    },
  }
);