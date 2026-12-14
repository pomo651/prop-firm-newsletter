"use client";

import { useEffect, useState } from "react";

const KEY = "ft-votes";

function readVoted(): number[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

// ▲ upvote for one source. The server enforces the limits; this browser just remembers what it voted.
export function VoteButton({ id, votes }: { id: number; votes: number }) {
  const [count, setCount] = useState(votes);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOn(readVoted().includes(id)), [id]);

  async function toggle() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/sources/vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source_id: id, up: !on }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setCount(json.votes);
      setOn(json.voted);
      try {
        const v = readVoted().filter((x) => x !== id);
        localStorage.setItem(KEY, JSON.stringify(json.voted ? [...v, id] : v));
      } catch {
        /* storage blocked: the vote still counts, the button just won't remember */
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="vote-wrap">
      <button type="button" className={`vote${on ? " on" : ""}`} onClick={toggle} disabled={busy}
        aria-pressed={on} aria-label={on ? "Remove your upvote" : "Upvote this source"}>
        ▲ {count}
      </button>
      {err && <span className="vote-err">{err}</span>}
    </span>
  );
}
