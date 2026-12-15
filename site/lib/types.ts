// Shapes returned by the public.ft_* RPCs. Safe to import from client components.

export type Category = "rule_change" | "launch" | "payout" | "pricing" | "promo" | "allegation" | "discussion";

export const CATEGORY_LABEL: Record<Category, string> = {
  rule_change: "Rule change", launch: "Launch", payout: "Payout",
  pricing: "Pricing", promo: "Promo", allegation: "Allegation", discussion: "Community talk",
};

export type Pick = {
  id: number; title: string; source: string; url: string;
  firm: string | null; category: Category | null; picked_at: string;
};

export type Stats = {
  sources: number;
  sourceKinds: Record<string, number>;
  items: number;
  items24h: number;
  picks: number;
  picks24h: number;
  editions: number;
  latestEdition: string | null;
  latest: Pick[];
  at: string;
};

// One story from a published edition (public.ft_week_stories); the home page shows the last 7 days.
export type WeekStory = {
  edition_date: string; n: number; headline: string; body: string | null; why: string | null;
  url: string | null; firm: string | null; category: Category | null; source: string | null;
};

export type Section = { headline: string; body: string; why?: string; sources?: string[] };

export type EditionSummary = {
  edition_date: string;
  subject: string;
  preview: string | null;
  status: "draft" | "published";
  published_at: string | null;
  section_count: number;
  headlines: string[];
  stories: { headline: string; firm: string | null; url: string | null }[];
};

export type Video = {
  video_url: string | null;
  title: string | null;
  status: "draft" | "approved" | "uploaded";
  approved_at: string | null;
};

export type Edition = {
  edition_date: string;
  subject: string;
  preview: string | null;
  intro: string | null;
  outro: string | null;
  sections: Section[];
  status: "draft" | "published";
  published_at: string | null;
  video: Video | null;
  ranking?: DailyRanking | null;
  override_reason?: string | null;
  review?: { result: "published" | "held" | "skipped"; reasons: string[]; warnings?: string[]; ran_at: string } | null;
};

export type OwnerAction = "publish" | "unpublish" | "approve_video" | "unapprove_video" | "mark_uploaded";

// ---------- source registry + scoring (supabase/migrations/20261214000000_*) ----------

export type Tier = 1 | 2 | 3 | 4 | 5 | 6;
export type TierInfo = { label: string; base: number; cap: number };

export type WeightBreakdown = {
  tier: Tier; tier_label: string; base: number; cap: number; trust: number; held_up: number; reviewed: number;
  voters: number; vote_bonus: number; affiliate_penalty: number; pending: boolean; uncapped: number; version: string;
};

export type PublicSource = {
  id: number; slug: string; name: string; url: string; channel_tier: Tier; status: "active" | "pending";
  affiliate: boolean; weight: number | null; breakdown: WeightBreakdown | null; added_by: string | null;
  items_30d: number; picked_30d: number; votes: number;
};

export type PublicSources = {
  scoring_version: string;
  tiers: Record<string, TierInfo>;
  votes: { window_days: number; min_voters: number; per_doubling: number; max_bonus: number };
  pending_weight: number;
  totals: { active: number; pending: number; by_readers: number; votes: number; submissions: number };
  sources: PublicSource[];
};

export type SourceDetail = Omit<PublicSource, "items_30d" | "picked_30d"> & {
  kind: string; tier_label: string; firm: string | null; description: string | null; created_at: string;
  weight_updated_at: string | null;
  items: { id: number; url: string; title: string; category: Category | null; status: "new" | "picked" | "rejected";
           verified: boolean | null; collected_at: string; firm: string | null }[];
};

export type Submission = {
  id: number; url: string; status: "pending" | "accepted" | "rejected" | "duplicate"; reason: string | null;
  decided_by: string | null; decided_at: string | null; created_at: string; source_slug: string | null;
};

// buzz from scoring v1.2 (Dec 15, 2026); older snapshots have no buzz.
export type ScoreParts = { source: number; impact: number; corroboration: number; buzz?: number; reach: number; freshness: number };
export type Engagement = { likes?: number; reposts?: number; replies?: number; comments?: number; upvotes?: number; views?: number };

export type RankedItem = {
  id: number; url: string; title: string; firm: string | null; category: Category | null;
  status: "new" | "picked" | "rejected";
  source: { id: number | null; name: string | null; tier: Tier | null; weight: number };
  confirmations: number; score: number; parts: ScoreParts;
  buzz?: { value: number; community_sources: number; engagement: Engagement | null };
  gates: { checked: boolean; allegation: boolean; window: boolean; discussion?: boolean; one_per_firm: boolean };
  passed: boolean; rank: number | null; top: boolean; impact_reason: string | null;
};

export type DailyRanking = {
  date: string; scoring_version: string; cutoff: string; top_n: number; min_score: number; computed_at: string;
  items: RankedItem[];
};

export type WeeklyPick = {
  rank?: number; id: number; url: string; title: string; firm: string | null; category: Category | null; day: string;
  day_score: number; follow_ups: number; still_live: boolean; week_score: number;
};

export type WeeklyRanking = { week_start: string; week_end: string; scoring_version: string; top: WeeklyPick[]; candidates: WeeklyPick[] };

export type ScoringConfig = {
  tiers: Record<string, TierInfo>;
  pending_weight: number;
  votes: { window_days: number; min_voters: number; per_doubling: number; max_bonus: number };
  trust: { window_days: number; floor: number; span: number };
  affiliate_penalty: number;
  item: {
    weights: ScoreParts; impact: Record<string, number>; impact_adj_max: number;
    reach: { top_firm: number; other_firm: number; unknown: number };
    freshness_floor: number; min_score: number; daily_top: number;
  };
  weekly: { top: number; follow_up_points: number; follow_up_max_days: number; still_live_points: number; max_promos: number; min_categories: number };
  top_firms: string[];
  enforce_ranking: boolean;
  buzz?: { hot: Record<string, number>; discussion_full: number; discussion_min: number; max_discussion: number };
};

export type Registry = { scoring_version: string; scoring: ScoringConfig; generated_at: string; sources: unknown[] };
