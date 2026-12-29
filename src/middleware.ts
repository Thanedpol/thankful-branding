import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-session";

/**
 * Admin gate: nothing under /admin is rendered without a valid passcode cookie.
 *
 * This file must stay in src/ next to app/ — Next.js ignores a middleware.ts in
 * the project root when the app lives in src/. The dashboard layout's own check
 * is not enough: Next renders the page alongside the layout, so a page that
 * reads data before the redirect still ships that data to the visitor. Every
 * dashboard page also calls requireAdmin() for the same reason.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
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

export const config = { matcher: ["/admin", "/admin/:path*"] };
