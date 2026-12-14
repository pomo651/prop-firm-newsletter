import { botRead, botWrite } from "@/lib/bot";

export const dynamic = "force-dynamic";

// GET: reader-suggested sources waiting for FT-PM.
// POST: [{id, decision: accept|reject, reason, name?, kind?, channel_tier?, firm?, affiliate?}]. Reasons are public.
export const GET = (req: Request) => botRead(req, "ft_pending_submissions");
export const POST = (req: Request) => botWrite(req, "ft_decide_submissions", "rows", "array");
