"use client";

import Link from "next/link";
import { useState } from "react";

const KINDS = [
  { v: "official", label: "Firm's own site" },
  { v: "firm_account", label: "Firm's official account" },
  { v: "press", label: "News site" },
  { v: "review", label: "Review site" },
  { v: "community", label: "Community / forum" },
  { v: "creator", label: "Creator" },
];

type Done = { status: string; reason: string | null; source_slug: string | null };

export function SuggestForm() {
  const [kind, setKind] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Done | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/sources/suggest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          url: f.get("url"), kind_hint: kind || null, firm: f.get("firm"), why: f.get("why"),
          affiliated: f.get("affiliated") === "on",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setDone(json);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="notice">
        {done.status === "duplicate" ? (
          <>We already follow this one: {done.reason}. {done.source_slug && <Link href={`/sources/${done.source_slug}`}>See it →</Link>}</>
        ) : (
          <>Thanks. FT-PM will review it within 48 hours, and the decision and the reason will appear in the <Link href="/sources/log">submissions log</Link>.</>
        )}
      </div>
    );
  }

  return (
    <form className="form" onSubmit={submit}>
      <label>Link<input name="url" type="url" required placeholder="https://x.com/…" /></label>
      <fieldset>
        <legend>What is it?</legend>
        <div className="chips">
          {KINDS.map((k) => (
            <button type="button" key={k.v} className={kind === k.v ? "on" : ""} onClick={() => setKind(kind === k.v ? "" : k.v)}>{k.label}</button>
          ))}
        </div>
      </fieldset>
      <label>Which firm(s)? <span className="opt">optional</span><input name="firm" maxLength={120} /></label>
      <label>Why should we follow it? <span className="opt">optional</span><textarea name="why" rows={3} maxLength={1000} /></label>
      <label className="check"><input type="checkbox" name="affiliated" /> I&apos;m affiliated with this source or a firm it covers. That&apos;s fine; we&apos;ll label it.</label>
      <div className="form-row">
        <button className="btn primary" type="submit" disabled={busy}>{busy ? "Sending…" : "Submit"}</button>
        {err && <span className="vote-err">{err}</span>}
      </div>
    </form>
  );
}
