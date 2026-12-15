import type { Metadata } from "next";
import { ClientOnly } from "@/desk/components/ClientOnly";
import { LeaderboardClient } from "./leaderboard-client";

export const metadata: Metadata = { title: "Streaks" };

export default function LeaderboardPage() {
  return (
    <ClientOnly>
      <LeaderboardClient />
    </ClientOnly>
  );
}
