// Trading Desk's home-screen app (linked from app/desk/layout.tsx). It opens on the office.
// Funded Tape's own pages have no manifest. scope stays "/" so links back to the newsletter
// open inside the app with the same cookies.
export function GET() {
  return Response.json(
    {
      name: "Trading Desk · Funded Tape",
      short_name: "Trading Desk",
      description: "A trading floor for independent traders: go to your desk, log every trade, keep your rules, build a streak.",
      start_url: "/desk/office",
      scope: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#ffffff",
      icons: [
        { src: "/deskhq/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/deskhq/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } },
  );
}
