"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { desk } from "@/desk/supabase";

// The one public channel (ROOM-6, ROOM-8): #floor in the side panel and the
// meeting room's chat are the same messages (desk_room_message, room 'meeting').
// One hook per page so there is one live subscription.
export type ChatMsg = { id: number; user_id: string; body: string; created_at: string };
export type ChatPerson = { display_name: string; color: string };
export type RoomChat = ReturnType<typeof useRoomChat>;

export function useRoomChat(onNew?: (m: ChatMsg) => void) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [people, setPeople] = useState<Record<string, ChatPerson>>({});
  const [error, setError] = useState("");
  const newRef = useRef(onNew);
  useEffect(() => {
    newRef.current = onNew;
  });

  const asked = useRef(new Set<string>());
  const loadPeople = useCallback(async (ids: string[]) => {
    const missing = ids.filter((id) => !asked.current.has(id));
    if (!missing.length) return;
    missing.forEach((id) => asked.current.add(id));
    const { data } = await desk().rpc("desk_people", { p_ids: missing });
    setPeople((p) => ({ ...p, ...Object.fromEntries(((data ?? []) as (ChatPerson & { user_id: string })[]).map((x) => [x.user_id, x])) }));
  }, []);

  const add = useCallback((m: ChatMsg) => {
    setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list.slice(-199), m]));
    loadPeople([m.user_id]);
  }, [loadPeople]);

  useEffect(() => {
    const sb = desk();
    sb.from("desk_room_message").select("id,user_id,body,created_at").eq("room", "meeting").order("created_at", { ascending: false }).limit(200)
      .then(({ data }) => {
        const rows = ((data ?? []) as ChatMsg[]).reverse();
        setMsgs(rows);
        loadPeople([...new Set(rows.map((m) => m.user_id))]);
      });
    const ch = sb
      .channel("desk:meeting-messages")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "desk_room_message" }, ({ new: m }) => {
        add(m as ChatMsg);
        newRef.current?.(m as ChatMsg);
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [add, loadPeople]);

  const send = useCallback(async (text: string) => {
    const body = text.trim();
    if (!body) return;
    const { data, error } = await desk().from("desk_room_message").insert({ body: body.slice(0, 500) }).select("id,user_id,body,created_at").single();
    setError(error ? "Didn't send. Try again." : "");
    // Show it now; the live insert event for it is de-duplicated by id.
    if (data) add(data as ChatMsg);
  }, [add]);

  return { msgs, people, error, send };
}
