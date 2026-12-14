import type { Metadata } from "next";
import Link from "next/link";
import { SuggestForm } from "@/components/SuggestForm";

export const metadata: Metadata = { title: "Suggest a source" };

export default function Suggest() {
  return (
    <article className="article">
      <Link className="back" href="/sources">← All sources</Link>
      <h1>Suggest a source</h1>
      <p className="lede">
        Know a channel that posts prop firm changes first? Send it. FT-PM reviews every suggestion within 48 hours and
        publishes the decision, with the reason, in the <Link href="/sources/log">submissions log</Link>. No account needed.
      </p>
      <SuggestForm />
    </article>
  );
}
