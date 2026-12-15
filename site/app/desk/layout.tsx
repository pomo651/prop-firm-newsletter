import type { Metadata, Viewport } from "next";
import "./desk.css";

// DeskHQ (docs/deskhq/PRD.md). Shares nothing with /hidden: no design/ or lib/ imports.
export const metadata: Metadata = {
  title: { default: "DeskHQ", template: "%s · DeskHQ" },
  description: "A trading floor for independent traders: go to your desk, log every trade, keep your rules, build a streak.",
  icons: { apple: "/deskhq/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "DeskHQ", statusBarStyle: "default" },
};

// The page is always the phone's width and can't be pinch-zoomed (Jason 2026-11-12).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return <div className="dq">{children}</div>;
}
