"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark, NAV } from "./Brand";

// Sticky top bar, Substack home style: logo, page pills, primary button. DESIGN.md §2.
export function SiteHeader() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand">
          <BrandMark />
          Funded Tape
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <Link className="btn primary top-cta" href="/daily">Read today&apos;s edition</Link>
      </div>
    </header>
  );
}
