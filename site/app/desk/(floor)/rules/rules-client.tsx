"use client";

import { useCallback, useEffect, useState } from "react";
import { PageFrame, useFloorShell } from "@/desk/components/FloorShell";
import { desk } from "@/desk/supabase";
import { friendlyError } from "@/desk/logic";

// The trader's own rules (PRD §8): up to 10, private, locked during a session.
type Rule = { id: string; text: string; position: number };

async function fetchRules(): Promise<Rule[]> {
  const { data } = await desk().from("desk_rule").select("id,text,position").is("archived_at", null).order("position").order("created_at");
  return (data ?? []) as Rule[];
}

export function RulesClient() {
  const { d } = useFloorShell();
  const [rules, setRules] = useState<Rule[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const locked = !!d.session;

  const load = useCallback(() => fetchRules().then(setRules), []);
  useEffect(() => {
    fetchRules().then(setRules);
  }, []);

  async function add() {
    const t = text.trim();
    if (!t) return;
    const { error } = await desk().from("desk_rule").insert({ text: t.slice(0, 120), position: rules.length + 1 });
    if (error) return setError(friendlyError(error));
    setText("");
    setError("");
    load();
  }

  async function archive(id: string) {
    const { error } = await desk().from("desk_rule").update({ archived_at: new Date().toISOString() }).eq("id", id);
    if (error) return setError(friendlyError(error));
    load();
  }

  return (
    <PageFrame title="My rules">
      <p className="muted">When you stop work you mark each rule kept or broken. Break one and the day is a ✗. Only you can see your rules.</p>
      {locked && <p className="dq-mark pending">🔒 At work · rules are locked until you stop</p>}
      <div className="dq-card">
        {rules.length === 0 ? (
          <p className="muted">No rules yet. Write at least one, like &ldquo;Max 3 trades a day&rdquo;, &ldquo;Done by 11:30 ET&rdquo; or &ldquo;Nothing in the first 5 minutes&rdquo;.</p>
        ) : (
          <ol className="dq-list" style={{ paddingLeft: 0 }}>
            {rules.map((r, i) => (
              <li key={r.id} className="dq-row between">
                <span>{i + 1}. {r.text}</span>
                <button className="dq-btn quiet small" onClick={() => archive(r.id)} disabled={locked}>Remove</button>
              </li>
            ))}
          </ol>
        )}
      </div>
      {rules.length < 10 && (
        <div className="dq-row">
          <input className="dq-input" value={text} maxLength={120} placeholder="A new rule" disabled={locked} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && add()} />
          <button className="dq-btn primary" onClick={add} disabled={locked || !text.trim()}>Add</button>
        </div>
      )}
      <p className="muted small">{rules.length}/10 rules. Changes apply from your next session.</p>
      {error && <p className="dq-error" role="alert">{error}</p>}
    </PageFrame>
  );
}
