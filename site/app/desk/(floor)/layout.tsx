import { ClientOnly } from "@/desk/components/ClientOnly";
import { FloorShell } from "@/desk/components/FloorShell";

// Office, Journal, Rules, Streaks: one floor that stays put while the pages change.
export default function FloorLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientOnly>
      <FloorShell>{children}</FloorShell>
    </ClientOnly>
  );
}
