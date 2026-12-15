"use client";

import { useEffect } from "react";

// Opens the "Show details" of the story the URL points at (#s-N), e.g. when a home card links here.
export function OpenFromHash() {
  useEffect(() => {
    const open = () => {
      const el = location.hash ? document.getElementById(location.hash.slice(1)) : null;
      const d = el?.querySelector<HTMLDetailsElement>("details.story-more");
      if (d) d.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
