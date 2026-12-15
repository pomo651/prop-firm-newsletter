import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// WORK-9: the "Still working" button on a check-in notification (public/sw.js).
// The service worker sends the site's cookies, so this runs as the trader.
export async function POST() {
  const cookieStore = await cookies();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false, reason: "signed_out" }, { status: 401 });
  const { data, error } = await supabase.rpc("desk_still_working");
  if (error) return NextResponse.json({ ok: false, reason: error.message }, { status: 409 });
  return NextResponse.json({ ok: true, next_check_at: data });
}
