"use client";

import { useEffect, useRef, useState } from "react";

// Tangerine only ever answers in meows (FLOOR-9). The engine picks the meow and shows the bubble.
export function CatChat({ reply, onClose, phone = false }: { reply: (text: string) => string; onClose: () => void; phone?: boolean }) {
  const [log, setLog] = useState<{ me: boolean; text: string }[]>([{ me: false, text: "Meow?" }]);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => logRef.current?.scrollTo(0, 1e9), [log]);

  function send() {
    const t = text.trim();
    if (!t) return;
    setText("");
    setLog((l) => [...l, { me: true, text: t }]);
    setTimeout(() => setLog((l) => [...l, { me: false, text: reply(t) }]), 500 + Math.random() * 700);
  }

  return (
    <div className={phone ? "dq-float dq-cat phone" : "dq-float dq-cat"} role="dialog" aria-label="Chat with Tangerine">
      <div className="dq-row between dq-panel-head">
        <strong>🐱 Tangerine · the office cat</strong>
        <button className="dq-btn quiet icon" onClick={onClose} aria-label="Close">×</button>
      </div>
      <div className="dq-chat-log" ref={logRef}>
        {log.map((m, i) => (
          <div key={i} className={m.me ? "dq-bubble me" : "dq-bubble kitty"}><span>{m.text}</span></div>
        ))}
      </div>
      <input
        ref={inputRef}
        className="dq-chat-input"
        value={text}
        placeholder={phone ? "Say something to Tangerine…" : "Say something to Tangerine… (Enter sends, Esc closes)"}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) send();
          if (e.key === "Escape") onClose();
        }}
      />
    </div>
  );
}
