// Shared by the top bar, bottom bar and rail (server-safe: no "use client").
export const NAV = [
  { href: "/", label: "Home" },
  { href: "/daily", label: "Daily newsletter" },
  { href: "/sources", label: "Sources" },
  { href: "/how-we-pick", label: "How we pick" },
  { href: "/desk", label: "Trading Desk" },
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
