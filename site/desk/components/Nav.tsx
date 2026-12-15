"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FeedbackButton } from "@/desk/components/FeedbackSheet";

// Kids Map-style navigation: brand + pill tabs + account pill on top (computer),
// a tab bar with the green "+" in the middle at the bottom (phone). The floor
// panel uses SideTabs, the same bar inside the panel.
const TABS = [
  { href: "/desk/office", label: "Office", ico: "🏢" },
  { href: "/desk/journal", label: "Journal", ico: "📓" },
  { href: "/desk/rules", label: "Rules", ico: "📏" },
  { href: "/desk/streaks", label: "Streaks", ico: "🏆" },
];

export type Me = { name: string; color: string };

export function Brand() {
  return (
    <Link href="/desk" className="dq-brand">
      Desk<b>HQ</b>
    </Link>
  );
}

export function AccountPill({ me, signedIn = true }: { me?: Me; signedIn?: boolean }) {
  if (!signedIn) return <Link className="dq-account plain" href="/desk/login">👤 Sign in</Link>;
  return (
    <Link className="dq-account" href="/desk/me" aria-label="Your profile">
      <span className="face" style={{ background: me?.color ?? "#6b7280" }} aria-hidden>{(me?.name ?? "?").slice(0, 1).toUpperCase()}</span>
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
    <nav className="dq-side-tabs" aria-label="DeskHQ">
      <TabLinks path={path} onLog={onLog} />
    </nav>
  );
}

export function Nav({ signedIn = true, me, onLog }: { signedIn?: boolean; me?: Me; onLog?: () => void }) {
  const path = usePathname();
  return (
    <>
      <header className="dq-head">
        <Brand />
        {signedIn && (
          <nav className="dq-pills" aria-label="DeskHQ">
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
        <nav className="dq-tabs" aria-label="DeskHQ">
          <TabLinks path={path} onLog={onLog} />
        </nav>
      )}
    </>
  );
}
