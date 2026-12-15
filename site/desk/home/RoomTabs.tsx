"use client";

import Image from "next/image";
import { useState } from "react";

const ROOMS = [
  {
    key: "desk", tab: "🪑 Work", img: "/deskhq/home/floor-desks.png", alt: "Traders at their desks",
    title: "Sit down to start work.",
    text: "Walk to an empty desk and press Enter. Your session starts and your desk lights up. Stand up, and DeskHQ checks your day against your rules before you go.",
    points: ["See who else is working, right now", "Each desk shows trades planned so far, like “3/3 planned”", "A clear start and end to your trading day"],
  },
  {
    key: "tea", tab: "☕ Take a break", img: "/deskhq/home/floor-tea.png", alt: "Traders talking in the tea room",
    title: "Step out for a coffee.",
    text: "The tea room is a voice room. Walk in, your mic turns on and everyone inside can hear you. Walk out and the call ends.",
    points: ["Audio only, no camera", "Up to 8 people at a time", "A real break away from the charts"],
  },
  {
    key: "meet", tab: "📋 Talk shop", img: "/deskhq/home/floor-meeting.png", alt: "Traders in the meeting room",
    title: "Talk about trading, not tips.",
    text: "The meeting room is a text chat with a new topic every day: where to put a stop, how to stop revenge trading, how many trades is enough.",
    points: ["One topic a day, the same for everyone", "No signals, no copy trading", "Learn how other traders keep their rules"],
  },
];

export function RoomTabs() {
  const [on, setOn] = useState("desk");
  const room = ROOMS.find((r) => r.key === on)!;
  return (
    <>
      <div className="dq-home-center">
        <div className="dq-home-tabs" role="tablist">
          {ROOMS.map((r) => (
            <button key={r.key} role="tab" aria-selected={r.key === on} onClick={() => setOn(r.key)}>{r.tab}</button>
          ))}
        </div>
      </div>
      <div className="dq-home-grid2 dq-home-pane" role="tabpanel">
        <Image src={room.img} alt={room.alt} width={660} height={435} />
        <div>
          <h3>{room.title}</h3>
          <p className="dq-home-lead">{room.text}</p>
          <ul className="dq-home-checks">{room.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </div>
    </>
  );
}
