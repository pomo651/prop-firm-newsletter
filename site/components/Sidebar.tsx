"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitch } from "./ThemeSwitch";

const icon = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const NAV = [
  { href: "/", label: "Home", icon: icon(<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />) },
  { href: "/daily", label: "Daily newsletter", icon: icon(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>) },
  { href: "/sources", label: "Sources", icon: icon(<><path d="M4 6h16M4 12h16M4 18h10" /></>) },
  { href: "/how-we-pick", label: "How we pick", icon: icon(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>) },
];

// Brand mark: three stacked "tape" bars in the accent colour.
export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="3" y="3" width="18" height="3" rx="1" />
      <rect x="3" y="8.5" width="18" height="3" rx="1" />
      <path d="M3 14h18v7.2a.8.8 0 0 1-1.2.7L12 18l-7.8 3.9a.8.8 0 0 1-1.2-.7z" />
    </svg>
  );
}

export function Sidebar() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <aside className="sidebar">
      <Link href="/" className="brand">
        <BrandMark />
        Funded Tape
      </Link>
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}>
            {n.icon}
            {n.label}
          </Link>
        ))}
      </nav>
      <Link className="btn primary side-cta" href="/daily">Read today&apos;s edition</Link>
      <div className="sidebar-foot">
        <ThemeSwitch />
        <p className="fine">Independent prop firm news. Not financial advice.</p>
      </div>
    </aside>
  );
}
