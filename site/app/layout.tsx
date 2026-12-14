import type { Metadata } from "next";
import { Spectral } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Funded Tape — prop firm news that matters", template: "%s · Funded Tape" },
  description:
    "Funded Tape watches prop firm help centers, rule pages, X accounts, trade press and trader communities, and keeps only the few changes that matter.",
};

// Serif for headlines (DESIGN.md). Self-hosted by next/font at build time.
const spectral = Spectral({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-spectral" });

// Sets data-theme / data-accent before first paint so the page never flashes the wrong theme.
// Order: ?theme= / ?accent= in the URL (saved), then localStorage, then the OS setting. Skipped on /admin (bustem, light only).
const THEME_SCRIPT = `(function(){try{
var d=document.documentElement,q=new URLSearchParams(location.search),ls=localStorage;
if(location.pathname.indexOf('/admin')===0)return;
var t=q.get('theme'),a=q.get('accent');
if(t==='light'||t==='dark'||t==='system')ls.setItem('ft-theme',t);
if(a==='green'||a==='orange')ls.setItem('ft-accent',a);
t=ls.getItem('ft-theme')||'system';a=ls.getItem('ft-accent')||'orange';
if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
d.dataset.theme=t;d.dataset.accent=a;
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={spectral.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
