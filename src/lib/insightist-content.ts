/**
 * Insightist content posts (AI News, Global Insight, AI Lifehack, …).
 *
 * They live in their own collection (`insightist-content`) so the Insightist
 * portfolio, already several MB, stays light. Its groups are the news
 * categories. On the site they belong to Insightist: /portfolio/insightist
 * previews the newest under the CONTENT_GROUP heading, and CONTENT_PATH lists
 * every one.
 */
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/demo-data";
import type { EventItem } from "@/lib/portfolio-sessions";

export const CONTENT_COLLECTION = "insightist-content";

export type ContentCardData = {
  slug: string;
  title: string;
  category: string;
  image?: string;
  /** YYYY-MM-DD, from the start of the slug. Posts added in Admin have none. */
  date?: string;
  metrics?: EventItem["metrics"];
};

/** Post slugs start with the publish date: 2026-06-27-alibaba-happyhorse. */
export const contentDate = (slug: string) => /^(\d{4}-\d{2}-\d{2})-/.exec(slug)?.[1];

/** Every visible post, newest first. Undated posts (added in Admin) come first. */
export async function fetchContentCards(): Promise<ContentCardData[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const out: (ContentCardData & { order: number })[] = [];
  // Supabase returns at most 1,000 rows a request, so read page by page.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("portfolio_events")
      .select("slug,group_name,event_order,title,image,metrics")
      .eq("collection_slug", CONTENT_COLLECTION)
      .eq("hidden", false)
      .eq("has_content", true)
      .order("slug")
      .range(from, from + 999);
    if (error) throw new Error(`fetchContentCards: ${error.message}`);
    for (const r of data ?? [])
      out.push({
        slug: r.slug,
        title: r.title,
        category: r.group_name,
        order: r.event_order,
        ...(r.image ? { image: r.image } : {}),
        ...(contentDate(r.slug) ? { date: contentDate(r.slug) } : {}),
        ...(r.metrics ? { metrics: r.metrics as EventItem["metrics"] } : {}),
      });
    if ((data?.length ?? 0) < 1000) break;
  }
  return out
    .sort((a, b) => (b.date ?? "9999").localeCompare(a.date ?? "9999") || a.order - b.order)
    .map(({ order, ...card }) => (void order, card));
}
