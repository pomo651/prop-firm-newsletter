"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { Nav } from "@/desk/components/Nav";
import { FloorSkeleton, ShellSkeleton } from "@/desk/components/Skeletons";
import { useDesk } from "@/desk/useDesk";

// Office, Journal, Rules and Streaks share one layout (LAYOUT-A, docs/desk/page-layout-options.html).
// On a computer the floor and its side panel stay mounted across all four, so
// walking, presence and a tea room call survive a page change; the other pages
// open as a big card over the floor. On a phone, or signed out, they are plain pages.

// The 3D floor loads only on computers (FLOOR-10).
const FloorView = dynamic(() => import("@/desk/floor/FloorView").then((m) => m.FloorView), {
  ssr: false,
  loading: () => <FloorSkeleton />,
});

type Desk = ReturnType<typeof useDesk>;
const Ctx = createContext<{ d: Desk; onFloor: boolean } | null>(null);

export function useFloorShell() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFloorShell outside FloorShell");
  return v;
}

function usePhone(): boolean | null {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = matchMedia("(pointer: coarse), (max-width: 760px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone;
}

export function FloorShell({ children }: { children: React.ReactNode }) {
  const phone = usePhone();
  const d = useDesk();
  if (phone === null || d.loading) return <ShellSkeleton />;
  const onFloor = !phone && !!d.userId && !!d.profile;
  return (
    <Ctx.Provider value={{ d, onFloor }}>
      {onFloor ? <FloorView d={d}>{children}</FloorView> : children}
    </Ctx.Provider>
  );
}

// A page's frame: a card over the floor, or a normal page with the top nav.
export function PageFrame({ title, actions, children }: { title: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  const { d, onFloor } = useFloorShell();
  const router = useRouter();
  useEffect(() => {
    if (!onFloor) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector(".dq-sheet-bg") && router.push("/desk/office");
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onFloor, router]);

  const head = (
    <div className="dq-row between" style={{ flexWrap: "wrap" }}>
      <h1>{title}</h1>
      <span className="dq-row">
        {actions}
        {onFloor && <Link className="dq-btn icon" href="/desk/office" aria-label="Back to the floor">✕</Link>}
      </span>
    </div>
  );

  if (onFloor) {
    return (
      <div className="dq-modal-back" onClick={(e) => e.target === e.currentTarget && router.push("/desk/office")}>
        <section className="dq-modal dq-stack" role="dialog" aria-label={typeof title === "string" ? title : undefined}>
          {head}
          {children}
        </section>
      </div>
    );
  }
  return (
    <>
      <Nav signedIn={!!d.userId} me={d.profile ? { name: d.profile.display_name, color: d.profile.color } : undefined} />
      <main className="dq-wrap dq-stack">
        {head}
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
