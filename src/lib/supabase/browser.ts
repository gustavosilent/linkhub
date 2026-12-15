import { createBrowserClient } from "@supabase/ssr";

/** Browser client. Writes the same chunked auth cookies the server reads. */
export function createBrowserSupabase() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { detectSessionInUrl: false },
  });
}
