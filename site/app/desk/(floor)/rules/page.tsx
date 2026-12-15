import type { Metadata } from "next";
import { ClientOnly } from "@/desk/components/ClientOnly";
import { RulesClient } from "./rules-client";

export const metadata: Metadata = { title: "Rules" };

export default function RulesPage() {
  return (
    <ClientOnly>
      <RulesClient />
    </ClientOnly>
  );
}
