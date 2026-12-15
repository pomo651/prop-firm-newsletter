import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { GoogleButton } from "./google-button";

export const metadata: Metadata = { title: "Sign in" };

// Google only (ARCHITECTURE.md §1).
export default function LoginPage() {
  return (
    <>
      <main className="dq-wrap dq-stack" style={{ paddingTop: 48, maxWidth: 440 }}>
        <div className="dq-card dq-stack" style={{ padding: 28 }}>
          <p className="eyebrow">Trading Desk</p>
          <h1 style={{ margin: 0 }}>Sign in</h1>
          <p className="muted">Use your Google account. Your first sign-in creates your Trading Desk account.</p>
          <Suspense fallback={<button className="dq-btn primary big" disabled>Sign in with Google</button>}>
            <GoogleButton />
          </Suspense>
          <p className="dq-note">Free. Only your name shows to other traders.</p>
        </div>
        <p className="muted small">No signals, no copy trading, no group trades. Trading Desk is not investment advice.</p>
      </main>
      <SiteFooter />
    </>
  );
}
