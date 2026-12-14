import { NextResponse } from "next/server";
import { rpc } from "@/lib/db";
import { isBot, readerIds } from "@/lib/reader";

const KINDS = ["official", "firm_account", "press", "review", "community", "creator"];

// Body: {url, kind_hint?, firm?, why?, affiliated?}. FT-PM reviews it; the decision is public.
export async function POST(req: Request) {
  if (await isBot()) return NextResponse.json({ error: "Please use the form on the website." }, { status: 403 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.url !== "string") return NextResponse.json({ error: "a link is required" }, { status: 400 });
  const s = {
    url: b.url.trim().slice(0, 500),
    kind_hint: KINDS.includes(b.kind_hint) ? b.kind_hint : null,
    firm: typeof b.firm === "string" ? b.firm.trim() : null,
    why: typeof b.why === "string" ? b.why.trim() : null,
    affiliated: b.affiliated === true,
  };
  try {
    const { voter } = await readerIds();
    const result = await rpc<{ id: number; status: string; reason: string | null; source_slug: string | null }>(
      "ft_submit_source", { s, submitter: voter });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.replace(/^ft_submit_source: /, "") }, { status: 400 });
  }
}
