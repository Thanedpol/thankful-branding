import { isSupabaseConfigured } from "@/lib/demo-data";

/**
 * Is Google sign-in switched on in Supabase? Read from its public settings, so
 * the button (and every mention of it) appears by itself once the owner turns
 * the provider on, and nobody meets a button that leads to an error page.
 */
export async function isGoogleLoginOn(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return false;
    const settings = (await res.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
