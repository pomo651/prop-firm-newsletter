"use client";

// 🎧 Wired in (ROOM-8): the call to action at your desk, with what it does.
export function WiredButton({ wired, busy, onClick }: { wired: boolean; busy: boolean; onClick: () => void }) {
  return (
    <div className="dq-stack" style={{ gap: 4 }}>
      <button className={wired ? "dq-btn big dq-wired on" : "dq-btn big dq-wired"} aria-pressed={wired} disabled={busy} onClick={onClick}>
        {wired ? "🎧 Wired in · tap to come back" : "🎧 Wired in"}
      </button>
      <p className="muted small" style={{ margin: 0 }}>
        {wired
          ? "#floor is muted and you can't open it. No chat bubbles over people. Others see your headphones."
          : "Focus mode: mutes #floor (you can't open it) and hides chat bubbles over people. Others see your headphones."}
      </p>
    </div>
  );
}
