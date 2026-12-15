"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomChat } from "@/desk/useRoomChat";

// The public channel's messages and input. The meeting room (ROOM-6) and the
// #floor tab (ROOM-8) show the same messages.
export function ChatLog({ chat, empty }: { chat: RoomChat; empty: string }) {
  const [text, setText] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo(0, 1e9);
  }, [chat.msgs]);

  return (
    <>
      <div className="dq-chat-log" ref={logRef}>
        {chat.msgs.length === 0 && <p className="muted small">{empty}</p>}
        {chat.msgs.map((m) => (
          <div key={m.id} className="dq-chat-line">
            <span className="dq-dot" style={{ background: chat.people[m.user_id]?.color ?? "#999" }} aria-hidden />
            <strong>{chat.people[m.user_id]?.display_name ?? "…"}</strong> <span>{m.body}</span>
          </div>
        ))}
      </div>
      {chat.error && <p className="dq-error small">{chat.error}</p>}
      <div className="dq-chat-rule">No trade calls or signals. Everyone trades their own plan.</div>
      <input
        className="dq-chat-input"
        value={text}
        maxLength={500}
        placeholder="Say something… (Enter sends, Esc to walk)"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            chat.send(text);
            setText("");
          }
          // Esc hands the arrow keys back to walking.
          if (e.key === "Escape") e.currentTarget.blur();
        }}
      />
    </>
  );
}

// Meeting room = text chat plus a daily topic (PRD ROOM-6).
export function MeetingChat({ topic, chat, onClose }: { topic: string; chat: RoomChat; onClose?: () => void }) {
  return (
    <div className="dq-float dq-meeting" role="complementary" aria-label="Meeting room">
      <div className="dq-row between dq-panel-head">
        <strong>📋 Meeting room</strong>
        {onClose && <button className="dq-btn quiet icon" onClick={onClose} aria-label="Close">×</button>}
      </div>
      <div className="dq-topic">💬 Today&apos;s topic: {topic}</div>
      <ChatLog chat={chat} empty="Nobody has said anything yet. Start on today's topic?" />
    </div>
  );
}
