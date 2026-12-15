import "server-only";
import { createClient } from "@supabase/supabase-js";

// All reads/writes go through the public.ft_* RPCs (schema funded_tape is not
// exposed). Service role key is server-only; see supabase/migrations.
function client() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

export * from "./types";
import type { EditionSummary, Edition, OwnerAction, Stats, DailyRanking, PublicSources, Registry, SourceDetail, Submission, WeeklyRanking, WeekStory } from "./types";

export const getStats = () => rpc<Stats>("ft_stats");
export const getEditions = (includeDrafts: boolean) =>
  rpc<EditionSummary[]>("ft_editions", { include_drafts: includeDrafts });
export const getWeekStories = (days = 7) => rpc<WeekStory[]>("ft_week_stories", { days });
export const getEdition = (date: string, includeDrafts: boolean) =>
  rpc<Edition | null>("ft_edition", { d: date, include_drafts: includeDrafts });

export const ownerAction = (date: string, action: OwnerAction, videoUrl?: string) =>
  rpc<Edition>("ft_owner_action", { d: date, action, video_url: videoUrl ?? null });

export const isPreview = (key: string | string[] | undefined) =>
  !!process.env.PREVIEW_KEY && key === process.env.PREVIEW_KEY;

// Source registry + scoring (supabase/migrations/20261214000000_*).

export const getRegistry = () => rpc<Registry>("ft_registry");
export const getPublicSources = () => rpc<PublicSources>("ft_public_sources");
export const getSource = (slug: string) => rpc<SourceDetail | null>("ft_public_source", { slug_in: slug });
export const getSubmissionsLog = (limit = 100) => rpc<Submission[]>("ft_submissions_log", { lim: limit });
export const getDailyRanking = (date: string) => rpc<DailyRanking>("ft_daily_ranking", { d: date });
export const getWeeklyRanking = (weekEnd: string) => rpc<WeeklyRanking>("ft_weekly_ranking", { week_end: weekEnd });

// Today's New York date (the edition date) and the Sunday that ends the latest full week.
export function nyToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function lastSunday(today: string) {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() === 0 ? 7 : d.getUTCDay()));
  return d.toISOString().slice(0, 10);
}
