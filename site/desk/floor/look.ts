import { useSyncExternalStore } from "react";

// The floor's look follows the site theme: light = day, dark = night (DESIGN.md §7).
// The floor's own Day/Night switch changes the site theme, the same setting as the
// footer's Light/Dark (components/ThemeSwitch.tsx), so the two never disagree.

export type Look = "day" | "night";

export const siteLook = (): Look => (document.documentElement.dataset.theme === "dark" ? "night" : "day");

export function watchLook(cb: (look: Look) => void) {
  const mo = new MutationObserver(() => cb(siteLook()));
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

export function setSiteLook(look: Look) {
  const theme = look === "night" ? "dark" : "light";
  try {
    localStorage.setItem("ft-theme", theme);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event("ft-prefs")); // keeps the footer's switch in step
}

export function useLook(): Look {
  return useSyncExternalStore(watchLook, siteLook, () => "day");
}
