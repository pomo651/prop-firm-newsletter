"use client";

import { useSyncExternalStore } from "react";

// Appearance (System / Light / Dark) and accent (Green / Orange) switches. DESIGN.md §6.
// The inline script in app/layout.tsx applies the saved choice before paint; this keeps it in sync after.

type Theme = "system" | "light" | "dark";
type Accent = "green" | "orange";
const DEFAULT_ACCENT: Accent = "orange"; // keep in sync with THEME_SCRIPT in app/layout.tsx and :root in globals.css

const read = <T extends string>(key: string, fallback: T): T => {
  try {
    return (localStorage.getItem(key) as T) || fallback;
  } catch {
    return fallback;
  }
};
const save = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
};

function apply(theme: Theme, accent: Accent) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.accent = accent;
}

const Sun = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const Moon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);
const Screen = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);

const THEMES: { v: Theme; label: string; icon: React.ReactNode }[] = [
  { v: "system", label: "Auto", icon: <Screen /> },
  { v: "light", label: "Light", icon: <Sun /> },
  { v: "dark", label: "Dark", icon: <Moon /> },
];
const ACCENTS: { v: Accent; label: string }[] = [
  { v: "orange", label: "Orange" },
  { v: "green", label: "Green" },
];

// Saved choice as one snapshot string ("theme|accent"); null on the server so SSR and hydration match.
const EVT = "ft-prefs";
const snapshot = () => `${read<Theme>("ft-theme", "system")}|${read<Accent>("ft-accent", DEFAULT_ACCENT)}`;
function subscribe(cb: () => void) {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  // follow the OS while on "system"
  const onOs = () => read<Theme>("ft-theme", "system") === "system" && apply("system", read<Accent>("ft-accent", DEFAULT_ACCENT));
  // another tab changed the choice: apply it here too
  const onStorage = () => {
    apply(read<Theme>("ft-theme", "system"), read<Accent>("ft-accent", DEFAULT_ACCENT));
    cb();
  };
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", onStorage);
  mq.addEventListener("change", onOs);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", onStorage);
    mq.removeEventListener("change", onOs);
  };
}

export function ThemeSwitch() {
  const snap = useSyncExternalStore(subscribe, snapshot, () => null);
  const [theme, accent] = snap ? (snap.split("|") as [Theme, Accent]) : [null, null];

  const pickTheme = (t: Theme) => {
    save("ft-theme", t);
    apply(t, accent ?? DEFAULT_ACCENT);
    window.dispatchEvent(new Event(EVT));
  };
  const pickAccent = (a: Accent) => {
    save("ft-accent", a);
    apply(theme ?? "system", a);
    window.dispatchEvent(new Event(EVT));
  };

  return (
    <div className="prefs">
      <div className="pref-label">Appearance</div>
      <div className="prefs-row">
        <div className="seg" role="group" aria-label="Appearance">
          {THEMES.map((x) => (
            <button key={x.v} type="button" aria-pressed={theme === x.v} title={x.label} aria-label={x.label} onClick={() => pickTheme(x.v)}>
              {x.icon}
            </button>
          ))}
        </div>
        <div className="seg dots" role="group" aria-label="Accent colour">
          {ACCENTS.map((x) => (
            <button key={x.v} type="button" aria-pressed={accent === x.v} title={x.label} aria-label={x.label} onClick={() => pickAccent(x.v)}>
              <i className={`dot dot-${x.v}`} aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
