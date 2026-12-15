import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { aiConfigured, readTrade } from "@/desk/ai-read";

// POST { text?, image?: { base64, mediaType } } -> { ok, result? }.
// Signed-in traders only, 30 reads per day (desk_take_ai_read). Without an
// API key it answers { ok: false, reason: "unavailable" } and the form opens empty.
const MAX_IMAGE_BASE64 = 4_000_000;

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false, reason: "signed_out" }, { status: 401 });
  if (!aiConfigured()) return NextResponse.json({ ok: false, reason: "unavailable" });

  const body = (await request.json().catch(() => null)) as { text?: unknown; image?: { base64?: unknown; mediaType?: unknown } } | null;
  const text = typeof body?.text === "string" ? body.text.slice(0, 1000) : undefined;
  const image =
    typeof body?.image?.base64 === "string" &&
    body.image.base64.length <= MAX_IMAGE_BASE64 &&
    ["image/jpeg", "image/png", "image/webp"].includes(String(body.image.mediaType))
      ? { base64: body.image.base64, mediaType: String(body.image.mediaType) }
      : undefined;
  if (!text?.trim() && !image) return NextResponse.json({ ok: false, reason: "empty" }, { status: 400 });

  const { data: allowed } = await supabase.rpc("desk_take_ai_read");
  if (!allowed) return NextResponse.json({ ok: false, reason: "limit" });

  const result = await readTrade({ text, image });
  return NextResponse.json(result ? { ok: true, result } : { ok: false, reason: "failed" });
}
