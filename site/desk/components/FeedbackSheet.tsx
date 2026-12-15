"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { desk } from "@/desk/supabase";
import { shrink } from "@/desk/components/LogTradeSheet";

// Feedback to the Trading Desk team (PRD §13 "Feedback"). Two ways in, one form:
// the "💬 Feedback" pill on every page (via "button") and the suggestion box
// on the floor or on /me (via "box", a yellow note). Signed in only, 5 a day;
// the email is the account's own (the server reads it, not this form).
type Kind = "bug" | "idea" | "other";
type State = "form" | "sending" | "sent" | "limit" | "signed_out";
const KINDS: [Kind, string][] = [["bug", "Bug"], ["idea", "Idea"], ["other", "Other"]];

export function FeedbackSheet({ via = "button", onClose }: { via?: "button" | "box"; onClose: () => void }) {
  const box = via === "box";
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("bug");
  const [body, setBody] = useState("");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [state, setState] = useState<State>("form");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    desk().auth.getUser().then(async ({ data }) => {
      setEmail(data.user?.email ?? null);
      if (!data.user) return;
      const { data: p } = await desk().from("desk_profile").select("display_name").eq("user_id", data.user.id).maybeSingle();
      setName(p?.display_name ?? "");
    });
  }, []);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && state !== "sending" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose, state]);

  async function pick(file: File | null | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    const blob = await shrink(file);
    setShot({ blob, url: URL.createObjectURL(blob) });
  }

  async function send() {
    setError("");
    setState("sending");
    const sb = desk();
    const { data } = await sb.auth.getUser();
    if (!data.user) return setState("signed_out");
    let screenshotPath: string | null = null;
    if (shot) {
      screenshotPath = `${data.user.id}/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await sb.storage.from("desk-feedback").upload(screenshotPath, shot.blob, { contentType: "image/jpeg" });
      if (upErr) {
        setState("form");
        return setError("The screenshot didn't upload. Try again, or remove it and send.");
      }
    }
    const res = await fetch("/api/desk/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, body, page: location.pathname, via, screenshotPath }),
    }).catch(() => null);
    const answer = (await res?.json().catch(() => null)) as { ok: boolean; reason?: string } | null;
    if (answer?.ok) return setState("sent");
    if (answer?.reason === "limit") return setState("limit");
    if (answer?.reason === "signed_out") return setState("signed_out");
    setState("form");
    setError("Didn't send. Check your connection and try again.");
  }

  const title = box ? "Suggestion box" : "Send feedback";
  const signedOut = email === null || state === "signed_out";

  return (
    <div className="dq-sheet-bg" onClick={(e) => e.target === e.currentTarget && state !== "sending" && onClose()}>
      <div className={box ? "dq-sheet dq-stack dq-fb note" : "dq-sheet dq-stack dq-fb"} role="dialog" aria-label={title}>
        <div className="dq-row between">
          <span className="dq-sheet-title">{title}</span>
          <button className="dq-btn quiet icon" onClick={onClose} aria-label="Close" disabled={state === "sending"}>×</button>
        </div>

        {signedOut ? (
          <div className="dq-fb-done">
            <p className="big" aria-hidden>🔒</p>
            <strong>Sign in to send feedback</strong>
            <p className="muted small">So we know who to reply to, and to keep out bots.</p>
            <Link className="dq-btn primary big" href="/desk/login">Continue with Google</Link>
          </div>
        ) : state === "sent" ? (
          <div className="dq-fb-done">
            <p className="big" aria-hidden>{box ? "📮" : "✅"}</p>
            <strong>{box ? "In the box." : "Sent."} Thanks{name ? `, ${name}` : ""}.</strong>
            <p className="muted small">We read every message. If we reply, it goes to {email}.{box && " Tangerine is guarding it. 🐱"}</p>
            <button className="dq-btn big" onClick={onClose}>{box ? "Back to work" : "Done"}</button>
          </div>
        ) : state === "limit" ? (
          <div className="dq-fb-done">
            <p className="big" aria-hidden>🙏</p>
            <strong>That&apos;s 5 for today</strong>
            <p className="muted small">You can send up to 5 a day. Thanks for all of them. Come back tomorrow.</p>
            <button className="dq-btn big" onClick={onClose}>OK</button>
          </div>
        ) : (
          <>
            <p className="muted small" style={{ margin: 0 }}>{box ? "Bugs, ideas, anything. The Trading Desk team reads every note." : "Goes straight to the Trading Desk team."}</p>
            <div className="dq-seg" role="group" aria-label="Type">
              {KINDS.map(([k, label]) => (
                <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{label}</button>
              ))}
            </div>
            <div>
              <textarea
                className="dq-input dq-fb-text"
                value={body}
                maxLength={2000}
                autoFocus
                placeholder={kind === "bug" ? "What happened? What did you expect?" : kind === "idea" ? "What would make Trading Desk better for you?" : "Anything on your mind…"}
                onChange={(e) => setBody(e.target.value)}
                onPaste={(e) => {
                  const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/"));
                  if (f) { e.preventDefault(); pick(f); }
                }}
                aria-label="Your message"
              />
              <div className="dq-row between small muted"><span>Tip: paste a screenshot right into the box.</span><span>{body.length} / 2000</span></div>
            </div>
            {shot ? (
              <div className="dq-fb-shot">
                {/* A local blob preview; next/image can't optimize it. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shot.url} alt="Screenshot to send" />
                <button className="dq-btn quiet" onClick={() => setShot(null)}>Remove</button>
              </div>
            ) : (
              <button className="dq-btn" onClick={() => fileRef.current?.click()}>Add a screenshot</button>
            )}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
            {email && (
              <p className="dq-fb-from">
                <span className="face" aria-hidden>{(name || email).slice(0, 1).toUpperCase()}</span>
                <span>{box ? "Signed" : "From"} <b>{email}</b> · replies go here</span>
              </p>
            )}
            {error && <p className="dq-error" role="alert">{error}</p>}
            <button className="dq-btn primary big" onClick={send} disabled={!body.trim() || state === "sending"}>
              {state === "sending" ? "Sending…" : box ? "Drop it in the box" : "Send"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// The "💬 Feedback" pill (version A). Opens the form wherever you are.
// onOpenChange lets the floor turn its keys off while the form is open.
export function FeedbackButton({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const toggle = (v: boolean) => { setOpen(v); onOpenChange?.(v); };
  return (
    <>
      <button className="dq-account plain dq-fb-pill" onClick={() => toggle(true)} aria-label="Send feedback">
        <span className="dq-fb-word">Feedback</span>
      </button>
      {open && <FeedbackSheet onClose={() => toggle(false)} />}
    </>
  );
}
