import type { Metadata } from "next";
import { ClientOnly } from "@/desk/components/ClientOnly";
import { MeSkeleton } from "@/desk/components/Skeletons";
import { MeClient } from "./me-client";

export const metadata: Metadata = { title: "Me" };

export default function MePage() {
  return (
    <ClientOnly fallback={<MeSkeleton />}>
      <MeClient />
    </ClientOnly>
  );
}
