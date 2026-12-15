import Link from "next/link";
import { BrandMark, NAV } from "./Brand";
import { ThemeSwitch } from "./ThemeSwitch";

// Bottom bar: brand + disclaimer, page links, Appearance and accent switch. DESIGN.md §2 and §6.
export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="footer-in">
        <div className="footer-brand">
          <Link href="/" className="brand">
            <BrandMark />
            Funded Tape
          </Link>
          <p className="fine">Independent prop firm news. Not financial advice.</p>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>{n.label}</Link>
          ))}
        </nav>
        <ThemeSwitch />
      </div>
    </footer>
  );
}
