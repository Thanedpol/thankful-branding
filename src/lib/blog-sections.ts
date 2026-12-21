import type { BlogPreview } from "@/lib/types";

/**
 * The blog has two sections. A post tagged with DATA_MARKETING_TAG is listed on
 * /data-marketing; every other post is listed on /blog. Articles of both live at
 * /blog/<slug>, so moving a post between sections only takes a tag change.
 */
export const DATA_MARKETING_TAG = "Data & Marketing";

export type BlogSection = "ai" | "data";

export const SECTION_PATH: Record<BlogSection, string> = { ai: "/blog", data: "/data-marketing" };

const isSectionTag = (t: string) => t.trim().toLowerCase() === DATA_MARKETING_TAG.toLowerCase();

/** Tags without the one that marks the section (the editor shows that separately). */
export const withoutSectionTag = (tags: string[]) => tags.filter((t) => !isSectionTag(t));

/** Tags to save for a post in `section`. Typing the section tag by hand counts too. */
export function tagsForSection(tags: string[], section: BlogSection): string[] {
  const rest = withoutSectionTag(tags);
  return section === "data" || rest.length < tags.length ? [DATA_MARKETING_TAG, ...rest] : rest;
}

export function sectionOf(post: Pick<BlogPreview, "tags">): BlogSection {
  return (post.tags ?? []).some(isSectionTag) ? "data" : "ai";
}
