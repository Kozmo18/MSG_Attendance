import { createClient } from "@supabase/supabase-js";

// SERVER ONLY. Used exclusively inside server actions for Auth admin calls
// (create invite links, disable accounts, list users). Never import in a client component.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set. Add it to .env.local (server only).");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
