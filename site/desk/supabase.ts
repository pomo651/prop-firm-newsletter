"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Trading Desk's own browser client (the new product imports nothing from lib/).
// Access control is RLS plus the desk_* RPCs (docs/desk/ARCHITECTURE.md §3).
let client: SupabaseClient | null = null;

export function desk(): SupabaseClient {
  client ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  return client;
}
