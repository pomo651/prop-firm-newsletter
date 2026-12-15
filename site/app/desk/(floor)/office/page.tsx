import type { Metadata } from "next";
import { ClientOnly } from "@/desk/components/ClientOnly";
import { OfficeClient } from "./office-client";

export const metadata: Metadata = { title: "Office" };

export default function OfficePage() {
  return (
    <ClientOnly>
      <OfficeClient />
    </ClientOnly>
  );
}
