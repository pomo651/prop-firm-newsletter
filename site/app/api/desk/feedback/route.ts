import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

// POST { kind, body, page?, via?, screenshotPath? } -> { ok } | { ok: false, reason }.
// Signed-in traders only, 5 a day (desk_send_feedback). The row is saved first;
// then, when RESEND_API_KEY is set, it's emailed to FEEDBACK_TO with Reply-To
// set to the trader's own Google email, screenshot attached.
const KINDS = ["bug", "idea", "other"] as const;
const LABEL = { bug: "🐞 Bug", idea: "💡 Idea", other: "💬 Other" };

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false, reason: "signed_out" }, { status: 401 });

  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = KINDS.find((k) => k === b?.kind);
  const text = typeof b?.body === "string" ? b.body.trim() : "";
  const page = typeof b?.page === "string" ? b.page.slice(0, 200) : null;
  const via = b?.via === "box" ? "box" : "button";
  const shot = typeof b?.screenshotPath === "string" && b.screenshotPath.startsWith(`${auth.user.id}/`) ? b.screenshotPath : null;
  if (!kind || !text || text.length > 2000) return NextResponse.json({ ok: false, reason: "invalid" }, { status: 400 });

  const { data: id, error } = await supabase.rpc("desk_send_feedback", { p_kind: kind, p_body: text, p_page: page, p_via: via, p_screenshot_path: shot });
  if (error) return NextResponse.json({ ok: false, reason: "failed" }, { status: 500 });
  if (!id) return NextResponse.json({ ok: false, reason: "limit" });

  const key = process.env.RESEND_API_KEY;
  if (key) {
    const { data: profile } = await supabase.from("desk_profile").select("display_name").eq("user_id", auth.user.id).maybeSingle();
    const name = profile?.display_name ?? auth.user.email;
    const attachments: { filename: string; content: string }[] = [];
    if (shot) {
      const { data: file } = await supabase.storage.from("desk-feedback").download(shot);
      if (file) attachments.push({ filename: "screenshot.jpg", content: Buffer.from(await file.arrayBuffer()).toString("base64") });
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.FEEDBACK_FROM ?? "Trading Desk <onboarding@resend.dev>",
        to: [process.env.FEEDBACK_TO ?? "pomo651.io@gmail.com"],
        reply_to: auth.user.email,
        subject: `[Trading Desk ${LABEL[kind]}] ${text.split("\n")[0].slice(0, 70)}`,
        text: [
          text,
          "",
          "—",
          `From: ${name} <${auth.user.email}>`,
          `Page: ${page ?? "?"} · via ${via === "box" ? "suggestion box" : "Feedback button"}`,
          shot ? "Screenshot attached." : "No screenshot.",
          `Feedback id: ${id}`,
        ].join("\n"),
        attachments,
      }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (!res?.ok) console.error("desk feedback email failed", id, res?.status, await res?.text().catch(() => ""));
    if (res?.ok && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
      await admin.from("desk_feedback").update({ emailed_at: new Date().toISOString() }).eq("id", id);
    }
  }
  return NextResponse.json({ ok: true });
}
