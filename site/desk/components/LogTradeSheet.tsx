"use client";

import { useEffect, useRef, useState } from "react";
import { desk } from "@/desk/supabase";
import { friendlyError, isValidPair, normalizePair, parseSpokenTrade } from "@/desk/logic";

// "+" -> Log a trade (PRD §5, LOG-1..7). The time is the server's; pair,
// direction and planned lock on save; Win/Loss and R can be filled later.

type Step = "choose" | "listening" | "reading" | "confirm";
type Source = "photo" | "voice" | "text";
type AiFilled = { pair?: boolean; direction?: boolean; planned?: boolean };

// The Web Speech API isn't in TypeScript's DOM lib everywhere.
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
};

function speechRecognition(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Screenshots go up as JPEG, at most 1600px on the long side.
export async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.85));
}

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

type AiAnswer = { ok: true; result: { pair: string; direction: "long" | "short"; planned: boolean | null } } | { ok: false; reason: string };

async function aiRead(body: unknown): Promise<AiAnswer> {
  try {
    const res = await fetch("/api/desk/read-trade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await res.json()) as AiAnswer;
  } catch {
    return { ok: false, reason: "failed" };
  }
}

export function LogTradeSheet({ userId, onClose, onSaved }: { userId: string; onClose: () => void; onSaved: () => void }) {
  const [step, setStep] = useState<Step>("choose");
  const [source, setSource] = useState<Source>("text");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [transcript, setTranscript] = useState("");
  const [pair, setPair] = useState("");
  const [direction, setDirection] = useState<"long" | "short" | null>(null);
  const [planned, setPlanned] = useState(false);
  const [result, setResult] = useState<"win" | "loss" | null>(null);
  const [r, setR] = useState("");
  const [ai, setAi] = useState<AiFilled>({});
  const [aiOriginal, setAiOriginal] = useState<unknown>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<Recognition | null>(null);
  const Speech = speechRecognition();

  useEffect(() => () => recRef.current?.stop(), []);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !saving) onClose(); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  function applyAi(answer: AiAnswer, fallback?: ReturnType<typeof parseSpokenTrade>) {
    if (answer.ok) {
      const res = answer.result;
      setPair(res.pair);
      setDirection(res.direction);
      if (res.planned !== null) setPlanned(res.planned);
      setAi({ pair: true, direction: true, planned: res.planned !== null });
      setAiOriginal(res);
      setNote("");
    } else {
      if (fallback) {
        if (fallback.pair) setPair(fallback.pair);
        if (fallback.direction) setDirection(fallback.direction);
        setPlanned(fallback.planned);
      }
      setNote(answer.reason === "limit" ? "You've used today's AI reads. Fill it in yourself." : fallback ? "" : "Fill it in yourself.");
    }
    setStep("confirm");
  }

  async function pickShot(file: File) {
    setSource("photo");
    setStep("reading");
    const blob = await shrink(file);
    setShot({ blob, url: URL.createObjectURL(blob) });
    applyAi(await aiRead({ image: { base64: await toBase64(blob), mediaType: "image/jpeg" } }));
  }

  function listen() {
    if (!Speech) return;
    setSource("voice");
    setTranscript("");
    setStep("listening");
    const rec = new Speech();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let text = "";
    rec.onresult = (e) => {
      text = Array.from(e.results).map((res) => res[0].transcript).join(" ");
      setTranscript(text);
    };
    rec.onerror = () => setNote("Didn't catch that. Say it again, or type it.");
    rec.onend = async () => {
      recRef.current = null;
      if (!text.trim()) {
        setStep("confirm");
        return;
      }
      const local = parseSpokenTrade(text);
      setStep("reading");
      // The transcript decides "planned" (LOG-3, LOG-5); the AI only helps with pair and direction.
      applyAi(await aiRead({ text }), local);
      setPlanned(local.planned);
      setAi((a) => ({ ...a, planned: false }));
    };
    recRef.current = rec;
    rec.start();
  }

  async function save() {
    setError("");
    const p = normalizePair(pair);
    if (!isValidPair(p)) return setError("Add the pair: 2–12 letters or digits, like NQ or EURUSD.");
    if (!direction) return setError("Pick Long or Short.");
    const rNum = r.trim() ? Number(r) : null;
    if (rNum !== null && !(rNum > 0 && rNum <= 100)) return setError("R is a positive number, like 2 or 0.5.");

    setSaving(true);
    const sb = desk();
    let screenshotPath: string | null = null;
    if (shot) {
      screenshotPath = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await sb.storage.from("desk-shots").upload(screenshotPath, shot.blob, { contentType: "image/jpeg" });
      if (upErr) {
        setSaving(false);
        return setError("The screenshot didn't upload. Try again, or save without it.");
      }
    }
    const { data, error: logErr } = await sb
      .rpc("desk_log_trade", {
        p_pair: p,
        p_direction: direction,
        p_planned: planned,
        p_source: source,
        p_screenshot_path: screenshotPath,
        p_transcript: transcript || null,
        p_ai_original: aiOriginal,
      })
      .single();
    if (logErr) {
      setSaving(false);
      return setError(friendlyError(logErr));
    }
    if (result || rNum !== null) {
      await sb.rpc("desk_set_result", { p_trade_id: (data as { id: string }).id, p_result: result, p_r: rNum });
    }
    onSaved();
  }

  const aiTag = <span className="dq-ai-tag">AI read · check it</span>;

  return (
    <div className="dq-sheet-bg" onClick={(e) => e.target === e.currentTarget && !saving && onClose()}>
      <div className="dq-sheet dq-stack" role="dialog" aria-label="Log a trade">
        <div className="dq-row between">
          <span className="dq-sheet-title">Log a trade</span>
          <button className="dq-btn quiet icon" onClick={onClose} aria-label="Close" disabled={saving}>×</button>
        </div>

        {step === "choose" && (
          <>
            <div className="dq-hero">
              <button onClick={() => fileRef.current?.click()}>
                <span className="ico" aria-hidden>📷</span>Screenshot
                <span className="small" style={{ fontWeight: 500, opacity: 0.9 }}>AI reads the pair</span>
              </button>
              <button onClick={listen} disabled={!Speech} title={Speech ? undefined : "This browser can't do voice. Type it instead."}>
                <span className="ico" aria-hidden>🎙</span>Say it
                <span className="small" style={{ fontWeight: 500, opacity: 0.9 }}>&ldquo;Long NQ, planned&rdquo;</span>
              </button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pickShot(e.target.files[0])} />
            <button className="dq-btn" style={{ width: "100%" }} onClick={() => { setSource("text"); setStep("confirm"); }}>
              ⌨️ Type it
            </button>
            <p className="dq-note">🕒 Saved with the time right now, which can&apos;t be changed. Add the result later if you like.</p>
            {!Speech && <p className="muted small">This browser can&apos;t do voice input (Chrome, Edge and Safari can).</p>}
          </>
        )}

        {step === "listening" && (
          <div className="dq-stack" style={{ textAlign: "center" }}>
            <p style={{ fontSize: 40, margin: 0 }}>🎙</p>
            <p className="muted">Say something like &ldquo;Long NQ, planned&rdquo;…</p>
            <p><strong>{transcript || "…"}</strong></p>
            <button className="dq-btn" onClick={() => recRef.current?.stop()}>Done</button>
          </div>
        )}

        {step === "reading" && <p className="muted">Reading…</p>}

        {step === "confirm" && (
          <>
            <p className="eyebrow">Trade · now · today</p>
            {/* A local blob preview; next/image can't optimize it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shot && <img className="dq-shot" src={shot.url} alt="Trade screenshot" />}
            {transcript && <p className="muted small">&ldquo;{transcript}&rdquo;</p>}
            {note && <p className="muted small">{note}</p>}
            <div>
              <label className="dq-label" htmlFor="dq-pair">Pair {ai.pair && aiTag}</label>
              <input id="dq-pair" className="dq-input" value={pair} onChange={(e) => { setPair(e.target.value.toUpperCase()); setAi((a) => ({ ...a, pair: false })); }} placeholder="NQ, EURUSD, GC…" autoCapitalize="characters" autoComplete="off" />
            </div>
            <div>
              <span className="dq-label">Direction {ai.direction && aiTag}</span>
              <div className="dq-seg" role="group" aria-label="Direction">
                {(["long", "short"] as const).map((d) => (
                  <button key={d} aria-pressed={direction === d} onClick={() => { setDirection(d); setAi((a) => ({ ...a, direction: false })); }}>
                    {d === "long" ? "Long ↑" : "Short ↓"}
                  </button>
                ))}
              </div>
            </div>
            <button className="dq-planned-card" aria-pressed={planned} onClick={() => { setPlanned((v) => !v); setAi((a) => ({ ...a, planned: false })); }}>
              <span className="target" aria-hidden>{planned ? "◉" : "○"}</span>
              <span>
                <strong>{planned ? "Planned trade" : "Not planned"}</strong> {ai.planned && aiTag}
                <br />
                <span className="muted small">It was in your plan before you entered. Can&apos;t change after saving.</span>
              </span>
            </button>
            <div>
              <span className="dq-label">Result · can wait</span>
              <div className="dq-row" style={{ flexWrap: "wrap" }}>
                <div className="dq-seg" role="group" aria-label="Result">
                  {(["win", "loss"] as const).map((v) => (
                    <button key={v} aria-pressed={result === v} onClick={() => setResult(result === v ? null : v)}>
                      {v === "win" ? "Win" : "Loss"}
                    </button>
                  ))}
                </div>
                <input className="dq-input dq-num-in" inputMode="decimal" value={r} onChange={(e) => setR(e.target.value)} placeholder="R" aria-label="R" />
              </div>
            </div>
            {error && <p className="dq-error" role="alert">{error}</p>}
            <button className="dq-btn primary big" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
