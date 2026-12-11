import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { BlogPreview } from "@/lib/types";

/**
 * Cached, cookie-free reads shared by every blog article page.
 *
 * The article itself has to stay per-request (members see more than anonymous
 * visitors), but the side rail, related posts and byline are the same for
 * everyone. Before this, each article view re-ran those queries one after
 * another. Admin saves bust these tags (see refreshPublic in admin/actions.ts),
 * so an edit shows up immediately; the timer only catches scheduled posts
 * going live on their own.
 */
export const BLOG_PREVIEWS_TAG = "blog-previews";
export const SITE_PROFILE_TAG = "site-profile";

/** Every published preview (no bodies), newest first. Throws on a query error
 *  so a failure is never cached; callers fall back to an empty list. */
export const getAllBlogPreviews = unstable_cache(
  async (): Promise<BlogPreview[]> => {
    const { data, error } = await createPublicClient()
      .from("blog_previews")
      .select("*")
      .order("published_at", { ascending: false });
    if (error) throw new Error(`blog_previews: ${error.message}`);
    return (data as BlogPreview[]) ?? [];
  },
  ["blog-previews-all"],
  { revalidate: 60, tags: [BLOG_PREVIEWS_TAG] }
);

/** The site owner's display name (the blog's single author). */
export const getSiteAuthorName = unstable_cache(
  async (): Promise<string | null> => {
    const { data, error } = await createPublicClient()
      .from("site_profile")
      .select("name")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error(`site_profile: ${error.message}`);
    return (data as { name?: string } | null)?.name || null;
  },
  ["site-author-name"],
  { revalidate: 600, tags: [SITE_PROFILE_TAG] }
);
