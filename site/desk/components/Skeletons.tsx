"use client";

import { usePathname } from "next/navigation";

// Loading states that mirror the real layout of each page, with no "Loading…" text.
// Computer vs phone is picked by CSS (same media query as FloorShell's usePhone),
// so the right one shows before React knows which device it is on.

type Page = "office" | "journal" | "rules" | "leaderboard";

function pageFor(path: string): Page {
  if (path.startsWith("/desk/journal")) return "journal";
  if (path.startsWith("/desk/rules")) return "rules";
  if (path.startsWith("/desk/streaks")) return "leaderboard";
  return "office";
}

function Bone({ w = "100%", h = 14, r, style }: { w?: number | string; h?: number; r?: number; style?: React.CSSProperties }) {
  return <span className="dq-skel" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

function Lines({ n, last = "60%" }: { n: number; last?: string }) {
  return (
    <div className="dq-stack" style={{ gap: 8 }}>
      {Array.from({ length: n }, (_, i) => <Bone key={i} w={i === n - 1 ? last : "100%"} />)}
    </div>
  );
}

function ListCard({ rows, eyebrow = true }: { rows: number; eyebrow?: boolean }) {
  return (
    <div className="dq-card dq-stack">
      {eyebrow && <Bone w={110} h={11} />}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="dq-row between">
          <span className="dq-row"><Bone w={10} h={10} r={5} /><Bone w={90 + ((i * 37) % 60)} /></span>
          <Bone w={60} />
        </div>
      ))}
    </div>
  );
}

function Title({ actions }: { actions?: boolean }) {
  return (
    <div className="dq-row between">
      <Bone w={150} h={30} style={{ margin: "12px 0 4px" }} />
      {actions && <Bone w={130} h={42} r={999} />}
    </div>
  );
}

// The "Today" panel: on the floor's side panel (computer) or the phone office page.
function TodayBody({ phone }: { phone?: boolean }) {
  return (
    <>
      <Bone w="100%" h={42} r={999} />
      <div className="dq-row between"><Bone w={100} h={30} /><Bone w={90} h={12} /></div>
      <div className="dq-card tint dq-stack">
        <Bone w={80} h={11} />
        <Bone w="70%" h={22} />
        <Bone w="85%" />
        {phone && <Bone w="100%" h={52} r={999} />}
      </div>
      <ListCard rows={2} />
      {!phone && <div className="dq-card"><Bone w={150} /></div>}
    </>
  );
}

// The body of a page that opens as a card over the floor, or as a plain page on a phone.
function PageBody({ page }: { page: Exclude<Page, "office"> }) {
  if (page === "journal") {
    return (
      <>
        <Title actions />
        <div className="dq-card go dq-row" style={{ gap: 32 }}>
          <div className="dq-stack" style={{ gap: 6 }}><Bone w={110} h={11} /><Bone w={40} h={32} /></div>
          <div className="dq-stack" style={{ gap: 6 }}><Bone w={80} h={11} /><Bone w={40} h={32} /></div>
        </div>
        <div className="dq-row between"><Bone w={42} h={42} r={999} /><Bone w={170} /><Bone w={42} h={42} r={999} /></div>
        <div className="dq-card dq-stack"><Bone w={90} h={24} r={999} /><Bone w="50%" /></div>
        <ListCard rows={3} eyebrow={false} />
      </>
    );
  }
  if (page === "rules") {
    return (
      <>
        <Title />
        <Lines n={2} />
        <ListCard rows={3} eyebrow={false} />
        <div className="dq-row"><Bone w="100%" h={44} r={12} /><Bone w={64} h={44} r={999} /></div>
      </>
    );
  }
  return (
    <>
      <Title />
      <Lines n={2} />
      <ListCard rows={5} eyebrow={false} />
    </>
  );
}

// Computer: the floor, its side panel, the account pills and (off the office) the page card.
export function FloorSkeleton() {
  const page = pageFor(usePathname());
  return (
    <div className="dq-floor-page">
      <div className="dq-floor-stage" />
      <aside className="dq-side">
        <div className="dq-banner"><Bone w={170} h={16} /><Bone w={70} h={20} r={999} /></div>
        <div className="dq-side-body dq-stack">
          <div style={{ marginTop: 8 }}><Bone w={110} h={26} /></div>
          <TodayBody />
        </div>
        <div className="dq-side-tabs dq-skel-tabs">
          {Array.from({ length: 5 }, (_, i) => <Bone key={i} w={i === 2 ? 48 : 36} h={i === 2 ? 40 : 30} r={i === 2 ? 16 : 8} />)}
        </div>
      </aside>
      <div className="dq-float tr dq-head-end"><Bone w={110} h={40} r={999} /><Bone w={120} h={40} r={999} /></div>
      {page !== "office" && (
        <div className="dq-modal-back">
          <section className="dq-modal dq-stack"><PageBody page={page} /></section>
        </div>
      )}
    </div>
  );
}

// Phone (and plain pages): top nav, page body, bottom tab bar.
export function PageSkeleton({ page, children }: { page?: Page; children?: React.ReactNode }) {
  const path = usePathname();
  const p = page ?? pageFor(path);
  return (
    <>
      <header className="dq-head"><Bone w={110} h={26} /><Bone w={120} h={40} r={999} /></header>
      <main className="dq-wrap dq-stack">{children ?? (p === "office" ? <TodayBody phone /> : <PageBody page={p} />)}</main>
      <div className="dq-tabs dq-skel-tabs">
        {Array.from({ length: 5 }, (_, i) => <Bone key={i} w={i === 2 ? 48 : 36} h={i === 2 ? 40 : 30} r={i === 2 ? 16 : 8} />)}
      </div>
    </>
  );
}

// Before the shell knows the device: both, and CSS shows one.
export function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading" aria-busy="true">
      <div className="dq-skel-desk"><FloorSkeleton /></div>
      <div className="dq-skel-phone"><PageSkeleton /></div>
    </div>
  );
}

// Profile page: a form of fields.
export function MeSkeleton() {
  return (
    <div role="status" aria-label="Loading" aria-busy="true">
      <PageSkeleton>
        <Title />
        <div className="dq-card dq-stack">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="dq-stack" style={{ gap: 6 }}><Bone w={90} h={12} /><Bone w="100%" h={44} r={12} /></div>
          ))}
          <Bone w={90} h={44} r={999} />
        </div>
      </PageSkeleton>
    </div>
  );
}

// A few rows inside an already-drawn card (Streaks table).
export function RowsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="dq-stack" role="status" aria-label="Loading" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="dq-row between">
          <span className="dq-row"><Bone w={20} /><Bone w={10} h={10} r={5} /><Bone w={90 + ((i * 37) % 60)} /></span>
          <span className="dq-row"><Bone w={30} /><Bone w={30} /></span>
        </div>
      ))}
    </div>
  );
}
