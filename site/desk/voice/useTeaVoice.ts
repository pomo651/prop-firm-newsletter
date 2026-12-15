"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TEA_CAP, TeaVoice } from "@/desk/voice/tea";

type VoiceState = { on: boolean; count: number; muted: boolean; level: number };
const OFF: VoiceState = { on: false, count: 0, muted: false, level: 0 };

// The tea room on a phone (ROOM-3/4/5/7): no door to walk through, so tapping
// the room card asks for the mic and joins the same `desk:tea` call the floor
// uses. Leaving the office page hangs up.
export function useTeaVoice(userId: string) {
  const ref = useRef<TeaVoice | null>(null);
  const [voice, setVoice] = useState<VoiceState>(OFF);
  const [error, setError] = useState("");

  const leave = useCallback(() => {
    ref.current?.leave();
    ref.current = null;
    setVoice(OFF);
  }, []);

  useEffect(() => leave, [leave]);

  useEffect(() => {
    if (!voice.on) return;
    const id = setInterval(() => {
      const me = ref.current?.levels().me ?? 0;
      setVoice((s) => (Math.abs(s.level - me) > 0.05 ? { ...s, level: me } : s));
    }, 80);
    return () => clearInterval(id);
  }, [voice.on]);

  async function join() {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      return setError("No microphone access, so you can't go into the tea room.");
    }
    // A phone has no floor presence to count the room before going in, so the
    // newcomer counts after joining and steps back out if it made the room too full.
    const joinedAt = Date.now();
    const v = new TeaVoice(userId, stream, (count) => {
      if (count > TEA_CAP && Date.now() - joinedAt < 5000) {
        leave();
        setError(`The tea room is full · ${TEA_CAP}/${TEA_CAP}`);
        return;
      }
      setVoice((s) => ({ ...s, count }));
    });
    ref.current = v;
    await v.join();
    if (ref.current === v) setVoice((s) => ({ ...s, on: true, count: Math.max(s.count, 1) }));
  }

  function toggleMute() {
    const muted = !voice.muted;
    ref.current?.setMuted(muted);
    setVoice((s) => ({ ...s, muted }));
  }

  return { voice, error, join, leave, toggleMute };
}
