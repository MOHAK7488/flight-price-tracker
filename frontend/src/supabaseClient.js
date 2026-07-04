import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Fails loudly at build/dev time instead of a confusing blank screen.
  console.error(
    "Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. " +
      "Copy frontend/.env.example to frontend/.env for local dev, " +
      "or set them as GitHub Actions secrets for the deployed build."
  );
}

// The anon key is safe to ship in client-side code by design - Supabase
// enforces access per-user via the row-level security policies in
// supabase/schema.sql, not by keeping this key secret.
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
