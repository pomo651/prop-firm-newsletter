import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

// Public site shell (Home, Daily): top bar, page, bottom bar. The admin has its own shell in app/admin/layout.tsx.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <SiteHeader />
      <main className="main">
        <div className="page">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
