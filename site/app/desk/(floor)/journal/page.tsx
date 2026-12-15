import type { Metadata } from "next";
import { ClientOnly } from "@/desk/components/ClientOnly";
import { JournalClient } from "./journal-client";

export const metadata: Metadata = { title: "Journal" };

export default function JournalPage() {
  return (
    <ClientOnly>
      <JournalClient />
    </ClientOnly>
  );
}
