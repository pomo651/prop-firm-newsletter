// GET /api/logo?d=topstep.com → that site's icon (via Google's favicon service), cached at the edge for 30 days.
// 404 when the site has no icon, so <Logo> falls back to the letter avatar.
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export async function GET(req: Request) {
  const d = new URL(req.url).searchParams.get("d")?.toLowerCase() ?? "";
  if (!DOMAIN.test(d) || d.length > 100) return new Response("bad domain", { status: 400 });
  const res = await fetch(`https://www.google.com/s2/favicons?domain=${d}&sz=128`, { redirect: "follow" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) {
    return new Response("no icon", { status: 404, headers: { "Cache-Control": "public, s-maxage=86400" } });
  }
  return new Response(res.body, {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400" },
  });
}
