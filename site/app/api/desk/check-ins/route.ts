import { NextResponse, type NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { checkInNotice, type CheckKind } from "@/desk/logic";

// WORK-9 check-ins. Supabase pg_cron calls this every minute while some open
// session's check-in is due (supabase/cron/deskhq_check_ins.sql). desk_check_tick
// moves each due session one step (ask -> remind at +20 min -> stopped at +30 min)
// and returns who to notify; this sends the Web Push to each of their browsers.
type Row = { user_id: string; kind: CheckKind; started_at: string; stop_at: string; time_zone: string; gate_due: boolean };
type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string };

// Constant-time secret check (same reasoning as lib/jobs/secret.ts; Trading Desk imports nothing from lib/).
function validSecret(provided: string | null): boolean {
  const expected = process.env.DESK_JOB_SECRET;
  if (!provided || !expected) return false;
  const h = (v: string) => createHash("sha256").update(v, "utf8").digest();
  return timingSafeEqual(h(provided), h(expected));
}

export async function POST(request: NextRequest) {
  if (!validSecret(request.headers.get("x-job-secret"))) return NextResponse.json({ ok: false }, { status: 401 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("desk_check_tick");
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  const rows = (data ?? []) as Row[];
  if (rows.length === 0) return NextResponse.json({ ok: true, notices: 0, sent: 0 });

  const { data: subs } = await db.from("desk_push_sub").select("*").in("user_id", [...new Set(rows.map((r) => r.user_id))]);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT!, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);

  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    rows.flatMap((r) => {
      const n = checkInNotice(r.kind, new Date(r.started_at), new Date(r.stop_at), r.time_zone, r.gate_due);
      const payload = JSON.stringify({
        ...n,
        // Absolute: phones that added the app before the move (2026-12-15) still get pushes through
        // blackout-clock's service worker, where a bare /desk/office path would not exist.
        url: new URL("/desk/office", request.nextUrl.origin).href,
        tag: "desk-check-in",
        actions: r.kind === "stopped" ? [] : [{ action: "still-working", title: "Still working" }],
      });
      return ((subs ?? []) as Sub[])
        .filter((s) => s.user_id === r.user_id)
        .map((s) =>
          webpush
            .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 30 * 60 })
            .then(() => void sent++)
            .catch((e: { statusCode?: number }) => {
              if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.endpoint);
            }),
        );
    }),
  );
  if (gone.length) await db.from("desk_push_sub").delete().in("endpoint", gone);
  return NextResponse.json({ ok: true, notices: rows.length, sent, removed: gone.length });
}
