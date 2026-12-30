import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/demo-data";
import { isAutomated, MAX_SECONDS, TARGETS } from "@/lib/reading";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const whole = (v: unknown, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : null;

/**
 * Adds reading depth, time and the next step to a view already counted by
 * /api/blog-view. The key is random and known only to that visit's own page, so
 * a caller can change nothing but its own view, and only on the same day.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured() || isAutomated(request.headers.get("user-agent") ?? ""))
    return NextResponse.json({ ok: true, skipped: true });

  let p: { key?: unknown; percent?: unknown; seconds?: unknown; target?: unknown };
  try {
    p = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const percent = whole(p?.percent, 100);
  const seconds = whole(p?.seconds, MAX_SECONDS);
  if (typeof p?.key !== "string" || !UUID.test(p.key) || percent === null || seconds === null)
    return NextResponse.json({ error: "Invalid data" }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("blog_views")
    .select("id")
    .eq("view_key", p.key)
    .gte("viewed_at", new Date(Date.now() - 86_400_000).toISOString())
    .maybeSingle();
  if (error) {
    // Most likely supabase/add-reading-analytics.sql has not been run yet.
    console.error("[blog-read] lookup failed", error.code, error.message);
    return NextResponse.json({ ok: false });
  }
  if (!data) return NextResponse.json({ ok: true, skipped: "no-view" });
  const { id } = data as { id: number };

  const target = typeof p.target === "string" && Object.hasOwn(TARGETS, p.target) ? p.target : null;
  const [read, click] = await Promise.all([
    admin
      .from("blog_views")
      .update({ read_percent: percent, read_seconds: seconds })
      .eq("id", id)
      // Two reports can arrive in the wrong order: never replace a longer reading by a shorter one.
      .or(`read_seconds.is.null,read_seconds.lte.${seconds}`),
    target &&
      admin
        .from("blog_clicks")
        .upsert({ view_id: id, target }, { onConflict: "view_id,target", ignoreDuplicates: true }),
  ]);
  if (read.error) console.error("[blog-read] update failed", read.error.code, read.error.message);
  if (click && click.error) console.error("[blog-read] click failed", click.error.code, click.error.message);
  return NextResponse.json({ ok: true });
}
