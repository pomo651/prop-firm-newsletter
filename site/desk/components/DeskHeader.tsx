"use client";

import { useEffect, useState } from "react";
import { Nav, type Me } from "@/desk/components/Nav";
import { desk } from "@/desk/supabase";

// The Trading Desk row under the site's top bar on pages that don't load the desk state
// (the landing): it asks the browser who's signed in, then shows the page pills and the
// account pill instead of "Sign in".
export function DeskHeader() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    const sb = desk();
    sb.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (!user) return;
      const { data: p } = await sb.from("desk_profile").select("display_name, color").eq("user_id", user.id).maybeSingle();
      setMe({ name: p?.display_name ?? (user.user_metadata?.full_name as string | undefined) ?? "Me", color: p?.color ?? "var(--dq-muted)" });
    });
  }, []);
  return <Nav wide signedIn={!!me} me={me ?? undefined} />;
}
