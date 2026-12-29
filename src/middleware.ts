import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-session";

/**
 * Two jobs:
 *   1. Admin gate — nothing under /admin is rendered without a valid passcode
 *      cookie. The dashboard layout's own check is not enough: Next renders the
 *      page alongside the layout, so a page that reads data before the redirect
 *      still ships that data. Every dashboard page also calls requireAdmin().
 *   2. Member sessions — renew an expired login and store the new cookie. Server
 *      Components can use a session but can't save a renewed one, and a renewal
 *      that isn't saved logs the member out.
 *
 * This file must stay in src/ next to app/ — Next.js ignores a middleware.ts in
 * the project root when the app lives in src/.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/login") return NextResponse.next();
    const ok = await verifyAdminToken(
      request.cookies.get(ADMIN_COOKIE)?.value,
      process.env.ADMIN_PASSCODE
    );
    if (ok) return NextResponse.next();

    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  return renewMemberSession(request);
}

async function renewMemberSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list: { name: string; value: string; options?: Record<string, unknown> }[]) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Contacts Supabase only when the login has expired. It proves nothing about
  // who the visitor is; code that needs that calls getUser().
  await supabase.auth.getSession();
  return response;
}

// Member sessions: only for requests that carry the login cookie (Supabase
// splits a long one into .0, .1 …), so ordinary visitors never pass through
// here. The project ref in the cookie name must match NEXT_PUBLIC_SUPABASE_URL.
export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    {
      source: "/((?!api/|auth/|_next/|.*\\.[a-zA-Z0-9]+$).*)",
      has: [{ type: "cookie", key: "sb-izbuvhonlucynhzsrhfd-auth-token" }],
    },
    {
      source: "/((?!api/|auth/|_next/|.*\\.[a-zA-Z0-9]+$).*)",
      has: [{ type: "cookie", key: "sb-izbuvhonlucynhzsrhfd-auth-token.0" }],
    },
  ],
};
