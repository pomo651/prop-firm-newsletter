import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Trading Desk sign-in (docs/desk/ARCHITECTURE.md §2). Runs only under /desk, so the
// newsletter pages never touch auth. Refreshes the Supabase session cookie and sends
// signed-out traders to /desk/login. The landing (/desk), sign-in and the public
// streak board stay open.
const PUBLIC = ["/desk", "/desk/login", "/desk/streaks"];

export function isPublicDeskPath(pathname: string): boolean {
  return PUBLIC.some((p) => (p === "/desk" ? pathname === p : pathname === p || pathname.startsWith(`${p}/`)));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Revalidates the session with Supabase Auth and refreshes it near expiry (@supabase/ssr proxy recipe).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  if (!user && !isPublicDeskPath(path)) {
    const signIn = new URL("/desk/login", request.url);
    signIn.searchParams.set("next", path);
    return NextResponse.redirect(signIn);
  }

  // Signed in already: /desk/login has nothing to do, so go where you were headed.
  if (user && path === "/desk/login") {
    const next = request.nextUrl.searchParams.get("next");
    const to = next && next.startsWith("/") && !next.startsWith("//") ? next : "/desk/office";
    return NextResponse.redirect(new URL(to, request.url));
  }

  return response;
}

export const config = {
  matcher: ["/desk", "/desk/:path*"],
};
