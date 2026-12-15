"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { desk } from "@/desk/supabase";

// Only same-site paths, so the callback can't be used as an open redirect.
function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/desk/office";
}

export function GoogleButton() {
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Sign-in didn't finish. Try again." : "");

  async function signIn() {
    setBusy(true);
    setError("");
    const next = safeNext(params.get("next"));
    const { error } = await desk().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/desk/login/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setBusy(false);
      setError("Google sign-in isn't available right now.");
    }
  }

  return (
    <div className="dq-stack">
      <button className="dq-btn primary big" onClick={signIn} disabled={busy}>
        {busy ? "Going to Google…" : "Sign in with Google"}
      </button>
      {error && <p className="dq-error" role="alert">{error}</p>}
    </div>
  );
}
