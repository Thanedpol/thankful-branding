import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * The logged-in member with a confirmed email, or null — SERVER ONLY. Orders are
 * matched to people by email alone, so an address nobody has confirmed must
 * never count: otherwise signing up with a buyer's email would open their files.
 * getUser() asks Supabase to verify the session; the cookie is not trusted.
 */
export async function verifiedMember(): Promise<{ user: User; email: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) return null;
  return { user, email: user.email.trim().toLowerCase() };
}

/** Same, when only the address matters. */
export async function verifiedEmail(): Promise<string | null> {
  return (await verifiedMember())?.email ?? null;
}
