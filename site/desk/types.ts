export type Profile = {
  user_id: string;
  display_name: string;
  color: string;
  avatar: string | null;
  time_zone: string;
  last_desk: number | null;
};

export type RuleSnapshot = { id: string; text: string };

export type Session = {
  id: string;
  user_id: string;
  desk_no: number | null;
  trading_day: string;
  rules: RuleSnapshot[];
  started_at: string;
  stopped_at: string | null;
  wired: boolean; // 🎧 Wired in (ROOM-8)
  next_check_at: string; // WORK-9: when we next ask "still working?"
  auto_stopped: boolean; // stopped for the trader after no answer
  gate_due: boolean; // auto-stopped with trades: the check is still owed
};

export type Trade = {
  id: string;
  session_id: string;
  trading_day: string;
  pair: string;
  direction: "long" | "short";
  planned: boolean;
  result: "win" | "loss" | null;
  r: number | null;
  source: "photo" | "voice" | "text";
  screenshot_path: string | null;
  transcript: string | null;
  created_at: string;
};

export type DayMark = {
  trading_day: string;
  trades: number;
  planned: number;
  mark: "kept" | "broken" | "pending";
  reason: string | null;
};

export type FloorRow = {
  user_id: string;
  display_name: string;
  color: string;
  avatar: string | null;
  desk_no: number | null;
  started_at: string;
  trades: number;
  planned: number;
  wired: boolean;
};

export type Streak = { current_streak: number; best_streak: number };
