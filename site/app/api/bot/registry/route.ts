import { botRead } from "@/lib/bot";

export const dynamic = "force-dynamic";

// The source registry + scoring config. Bots read this at the start of every run (plan/SCORING.md).
export const GET = (req: Request) => botRead(req, "ft_registry");
