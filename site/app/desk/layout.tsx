import type { Metadata, Viewport } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import "./desk.css";

// Trading Desk (docs/desk/PRD.md): Funded Tape's top bar on every page, then the desk.
// The desk code lives in desk/ and imports nothing from lib/ (the newsletter's data layer).
export const metadata: Metadata = {
  title: { default: "Trading Desk", template: "%s · Trading Desk" },
  description: "A trading floor for independent traders: go to your desk, log every trade, keep your rules, build a streak.",
  manifest: "/api/desk/manifest",
  icons: { apple: "/deskhq/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Trading Desk", statusBarStyle: "default" },
};

// The page is always the phone's width and can't be pinch-zoomed (Jason 2026-11-12).
// Only the desk pages; the newsletter keeps normal zoom.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#151617" },
  ],
};

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dq">
      <SiteHeader />
      {children}
    </div>
  );
}
