import { NextResponse } from "next/server";
import { getRegistry } from "@/lib/db";

export const dynamic = "force-dynamic";

// The full source registry and scoring config, public. Same data the bots read.
export async function GET() {
  return NextResponse.json(await getRegistry(), { headers: { "cache-control": "public, max-age=300" } });
}
