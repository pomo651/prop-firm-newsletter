"use client";

import { useState } from "react";
import { logoDomain } from "@/lib/logos";

// Round logo for a firm or source: the site's own icon when we know it, else the first letter.
export function Logo({ name, firm, url, className = "" }: { name: string; firm?: string | null; url?: string | null; className?: string }) {
  const domain = logoDomain({ firm, url });
  const [failed, setFailed] = useState<string | null>(null);
  const show = domain && failed !== domain;
  return (
    <span className={`avatar${show ? " has-logo" : ""} ${className}`.trim()} aria-hidden>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny cached icon; next/image adds nothing here
        <img src={`/api/logo?d=${domain}`} alt="" loading="lazy" decoding="async" onError={() => setFailed(domain)} />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
