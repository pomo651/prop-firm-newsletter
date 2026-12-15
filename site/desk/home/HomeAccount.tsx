"use client";

import { useEffect, useState } from "react";
import { AccountPill, type Me } from "@/desk/components/Nav";
import { desk } from "@/desk/supabase";

// The home page is static, so it asks the browser who's signed in. Signed in, the
// corner shows your account pill instead of "Sign in".
export function HomeAccount() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    const sb = desk();
    sb.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (!user) return;
      const { data: p } = await sb.from("desk_profile").select("display_name, color").eq("user_id", user.id).maybeSingle();
      setMe({ name: p?.display_name ?? (user.user_metadata?.full_name as string | undefined) ?? "Me", color: p?.color ?? "#6b7280" });
    });
  }, []);
  return <AccountPill me={me ?? undefined} signedIn={!!me} />;
}
