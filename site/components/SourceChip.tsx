"use client";

import { useState } from "react";

// Platform of a source link: twitter.com → x.com, youtu.be → youtube.com, old.reddit.com → reddit.com.
function host(u: string) {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    if (h === "twitter.com") return "x.com";
    if (h === "youtu.be" || h.endsWith(".youtube.com")) return "youtube.com";
    if (h.endsWith(".reddit.com")) return "reddit.com";
    return h;
  } catch {
    return "";
  }
}

// Small "icon ↗" link to an original source, the icon being that site's own (X, Reddit, YouTube, a firm's site).
export function SourceChip({ url, title }: { url: string; title: string }) {
  const h = host(url);
  const [failed, setFailed] = useState(false);
  return (
    <a className="src-chip" href={url} target="_blank" rel="noreferrer" title={title} aria-label={`${title} (opens in a new tab)`}>
      {h && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny cached icon; next/image adds nothing here
        <img src={`/api/logo?d=${h}`} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span className="src-chip-l" aria-hidden>{(h || "?").slice(0, 1).toUpperCase()}</span>
      )}
      <span aria-hidden>↗</span>
    </a>
  );
}
