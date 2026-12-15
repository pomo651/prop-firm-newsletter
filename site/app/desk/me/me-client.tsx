"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { Nav } from "@/desk/components/Nav";
import { MeSkeleton } from "@/desk/components/Skeletons";
import { FeedbackSheet } from "@/desk/components/FeedbackSheet";
import { desk } from "@/desk/supabase";
import { useDesk } from "@/desk/useDesk";
import type { Profile } from "@/desk/types";
import { AVATARS, avatarFor } from "@/desk/logic";

// Display name, color (avatar shirt) and time zone (the trading day, PRD §3).
const COLORS = ["#c8743c", "#3d7ea6", "#5b8c5a", "#8a5a9e", "#b5534a", "#2f8f88", "#a07a2c", "#5d6b8a"];

export function MeClient() {
  const d = useDesk();
  if (d.loading || !d.profile) return <MeSkeleton />;
  return <MeForm key={d.profile.user_id} profile={d.profile} onSaved={d.refresh} />;
}

function MeForm({ profile, onSaved }: { profile: Profile; onSaved: () => void }) {
  const [name, setName] = useState(profile.display_name);
  const [color, setColor] = useState(profile.color);
  const [tz, setTz] = useState(profile.time_zone);
  const [avatar, setAvatar] = useState(avatarFor(profile.user_id, profile.avatar));
  const [saved, setSaved] = useState("");
  const [box, setBox] = useState(false);
  const router = useRouter();
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];

  async function save() {
    const { error } = await desk().from("desk_profile").update({ display_name: name.trim().slice(0, 40), color, avatar, time_zone: tz }).eq("user_id", profile.user_id);
    setSaved(error ? "Didn't save. Try again." : "Saved ✓");
    if (!error) onSaved();
  }

  return (
    <>
      <Nav me={{ name: profile.display_name, color: profile.color }} />
      <main className="dq-wrap dq-stack">
        <h1>Me</h1>
        <div className="dq-card dq-stack">
          <div>
            <label className="dq-label" htmlFor="dq-name">Name (shown on the floor and the streaks board)</label>
            <input id="dq-name" className="dq-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <span className="dq-label">Character (you on the floor)</span>
            <div className="dq-avatars" role="radiogroup" aria-label="Character">
              {AVATARS.map((a) => (
                <button key={a} role="radio" aria-checked={avatar === a} aria-label={a} onClick={() => setAvatar(a)}>
                  {/* Small static previews from public/deskhq; next/image adds nothing here. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/deskhq/characters/previews/${a}.png`} alt="" width={64} height={64} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="dq-label">Color (your dot in chat, the at-work list and the streaks board)</span>
            <div className="dq-row" style={{ flexWrap: "wrap" }}>
              {COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} aria-label={c} aria-pressed={color === c}
                  style={{ width: 34, height: 34, borderRadius: "50%", background: c, border: color === c ? "3px solid var(--dq-ink)" : "3px solid transparent", boxShadow: color === c ? "0 0 0 2px var(--dq-surface) inset" : undefined }} />
              ))}
            </div>
          </div>
          <div>
            <label className="dq-label" htmlFor="dq-tz">Time zone (sets when your trading day starts)</label>
            <select id="dq-tz" className="dq-input" value={tz} onChange={(e) => setTz(e.target.value)}>
              {(zones.includes(tz) ? zones : [tz, ...zones]).map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </div>
          <button className="dq-btn primary big" onClick={save} disabled={!name.trim()}>Save</button>
          {saved && <p className="small muted">{saved}</p>}
        </div>
        <button className="dq-card dq-fb-box" onClick={() => setBox(true)}>
                    <span><strong>Suggestion box</strong><br /><span className="muted small">Found a bug or want something? Drop us a note, screenshot welcome.</span></span>
          <span aria-hidden>›</span>
        </button>
        {box && <FeedbackSheet via="box" onClose={() => setBox(false)} />}
        <button
          className="dq-btn"
          onClick={async () => {
            await desk().auth.signOut();
            router.replace("/desk");
          }}
        >
          Sign out
        </button>
        <p className="muted small">No signals, no copy trading, no group trades. Everyone trades their own account and their own plan. Trading Desk is not investment advice.</p>
      </main>
      <SiteFooter />
    </>
  );
}
