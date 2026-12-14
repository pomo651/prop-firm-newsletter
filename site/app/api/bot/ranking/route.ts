import { NextResponse } from "next/server";
import { botRead } from "@/lib/bot";
import { nyToday } from "@/lib/db";

export const dynamic = "force-dynamic";

// ?date=YYYY-MM-DD → daily Top N (scoring_config item.daily_top, 10 from v1.1) with score parts (default: today in New York).
// ?week=YYYY-MM-DD → weekly Top 5 for the 7 days ending that date.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const week = q.get("week");
  const date = q.get("date") ?? nyToday();
  const d = week ?? date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return NextResponse.json({ error: "bad date" }, { status: 400 });
  return week ? botRead(req, "ft_weekly_ranking", { week_end: week }) : botRead(req, "ft_daily_ranking", { d: date });
}
