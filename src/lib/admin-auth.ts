import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-session";

export { ADMIN_COOKIE };

/**
 * Passcode-based admin gate (replaces Supabase email/password for admin).
 * The admin area is unlocked by a single shared passcode stored server-side
 * in ADMIN_PASSCODE. On success /api/admin-login sets an httpOnly cookie with
 * a signed, expiring token (see lib/admin-session.ts — never the passcode
 * itself); this helper verifies it. Members still use Supabase auth separately.
 */
export async function isAdminAuthed() {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected) return false; // not configured → locked (safe default)
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value, expected);
}

/**
 * First line of every admin page, before it reads anything. The layout's check
 * runs alongside the page, not before it, so it can't keep data back.
 */
export async function requireAdmin() {
  if (!(await isAdminAuthed())) redirect("/admin/login");
}
