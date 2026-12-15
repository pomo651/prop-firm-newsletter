import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/desk/components/Nav";
import { GoogleButton } from "./google-button";

export const metadata: Metadata = { title: "Sign in" };

// Google only (ARCHITECTURE.md §1).
export default function LoginPage() {
  return (
    <main className="dq-wrap dq-stack" style={{ paddingTop: 20, maxWidth: 440 }}>
      <Brand />
      <div className="dq-card dq-stack" style={{ marginTop: 40, borderRadius: 24, padding: 24, boxShadow: "var(--dq-shadow)", border: 0 }}>
        <h1 style={{ margin: 0 }}>👋 Sign in</h1>
        <p className="muted">Use your Google account. Your first sign-in creates your DeskHQ account.</p>
        <Suspense fallback={<button className="dq-btn primary big" disabled>Sign in with Google</button>}>
          <GoogleButton />
        </Suspense>
        <p className="dq-note">✅ Free. Only your name shows to other traders.</p>
      </div>
      <p className="muted small">No signals, no copy trading, no group trades. DeskHQ is not investment advice.</p>
    </main>
  );
}
