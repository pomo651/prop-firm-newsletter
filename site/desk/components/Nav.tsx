"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/Brand";
import { FeedbackButton } from "@/desk/components/FeedbackSheet";

// Trading Desk navigation, in Funded Tape's look (DESIGN.md §7): under the site's top bar,
// a row with the Trading Desk name, outlined page pills and the account pill (computer);
// a tab bar with the accent "+" in the middle at the bottom (phone). The floor panel uses
// SideTabs, the same bar inside the panel. Icons are line drawings, no emoji.
const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const TABS = [
  { href: "/desk/office", label: "Office", ico: <Ico d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" /> },
  { href: "/desk/journal", label: "Journal", ico: <Ico d="M6 3h11a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1zM5 17h14M9 7h6M9 11h6" /> },
  { href: "/desk/rules", label: "Rules", ico: <Ico d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /> },
  { href: "/desk/streaks", label: "Streaks", ico: <Ico d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8zM8 21h8" /> },
];

export type Me = { name: string; color: string };

export function Brand() {
  return (
    <Link href="/desk" className="dq-brand">
      <BrandMark />
      Trading Desk
    </Link>
  );
}

export function AccountPill({ me, signedIn = true }: { me?: Me; signedIn?: boolean }) {
  if (!signedIn) return <Link className="dq-account plain" href="/desk/login">Sign in</Link>;
  return (
    <Link className="dq-account" href="/desk/me" aria-label="Your profile">
      <span className="face" style={{ background: me?.color ?? "var(--dq-muted)" }} aria-hidden>{(me?.name ?? "?").slice(0, 1).toUpperCase()}</span>
      {me?.name ?? "Me"}
    </Link>
  );
}

// The "+" logs a trade where the page can (the office); elsewhere it goes to the office.
function Plus({ onLog }: { onLog?: () => void }) {
  const inner = (
    <>
      <span aria-hidden>+</span>
      <span>Log trade</span>
    </>
  );
  return onLog ? (
    <button className="plus" onClick={onLog} aria-label="Log a trade">{inner}</button>
  ) : (
    <Link className="plus" href="/desk/office" aria-label="Log a trade">{inner}</Link>
  );
}

function TabLinks({ path, onLog }: { path: string; onLog?: () => void }) {
  const link = (t: (typeof TABS)[number]) => (
    <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}>
      <span className="ico" aria-hidden>{t.ico}</span>
      <span>{t.label}</span>
    </Link>
  );
  return (
    <>
      {TABS.slice(0, 2).map(link)}
      <Plus onLog={onLog} />
      {TABS.slice(2).map(link)}
    </>
  );
}

export function SideTabs({ onLog }: { onLog: () => void }) {
  const path = usePathname();
  return (
    <nav className="dq-side-tabs" aria-label="Trading Desk">
      <TabLinks path={path} onLog={onLog} />
    </nav>
  );
}

export function Nav({ signedIn = true, me, onLog, wide = false }: { signedIn?: boolean; me?: Me; onLog?: () => void; wide?: boolean }) {
  const path = usePathname();
  return (
    <>
      <header className={wide ? "dq-head wide" : "dq-head"}>
        <Brand />
        {signedIn && (
          <nav className="dq-pills" aria-label="Trading Desk">
            {TABS.map((t) => (
              <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}>
                {t.label}
              </Link>
            ))}
          </nav>
        )}
        <span className="dq-head-end">
          <FeedbackButton />
          <AccountPill me={me} signedIn={signedIn} />
        </span>
      </header>
      {signedIn && (
        <nav className="dq-tabs" aria-label="Trading Desk">
          <TabLinks path={path} onLog={onLog} />
        </nav>
      )}
    </>
  );
}
