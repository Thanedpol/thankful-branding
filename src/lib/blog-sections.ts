import type { BlogPreview } from "@/lib/types";

/**
 * The blog has two sections. A post tagged with DATA_MARKETING_TAG is listed on
 * /data-marketing; every other post is listed on /blog. Articles of both live at
 * /blog/<slug>, so moving a post between sections only takes a tag change.
 */
export const DATA_MARKETING_TAG = "Data & Marketing";

export type BlogSection = "ai" | "data";

export const SECTION_PATH: Record<BlogSection, string> = { ai: "/blog", data: "/data-marketing" };

export function sectionOf(post: Pick<BlogPreview, "tags">): BlogSection {
  const tag = DATA_MARKETING_TAG.toLowerCase();
  return (post.tags ?? []).some((t) => t.trim().toLowerCase() === tag) ? "data" : "ai";
}
