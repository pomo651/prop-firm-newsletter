import { NextResponse } from "next/server";
import { rpc } from "@/lib/db";
import { isBot, readerIds } from "@/lib/reader";

// Body: {source_id, up}. Upvote or take back an upvote. Limits live in SQL ft_vote_source.
export async function POST(req: Request) {
  if (await isBot()) return NextResponse.json({ error: "Please vote from the website." }, { status: 403 });
  const body = await req.json().catch(() => null);
  const id = Number(body?.source_id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "bad source" }, { status: 400 });
  try {
    const { voter, ip } = await readerIds();
    const result = await rpc<{ votes: number; voted: boolean }>("ft_vote_source", { sid: id, voter, ip, up: body?.up !== false });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.replace(/^ft_vote_source: /, "") }, { status: 400 });
  }
}
