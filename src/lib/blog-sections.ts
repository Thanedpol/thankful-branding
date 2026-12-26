import type { BlogPreview } from "@/lib/types";

/**
 * The blog has two sections. A post tagged with DATA_MARKETING_TAG is listed on
 * /data-and-marketing; every other post is listed on /ai. An article lives under
 * its section: build links with postPath(). Its address under the other section
 * redirects, so changing a post's tag moves it without breaking links. The old
 * /blog and /data-marketing addresses redirect from next.config.mjs.
 */
export const DATA_MARKETING_TAG = "Data & Marketing";

export type BlogSection = "ai" | "data";

export const SECTION_PATH: Record<BlogSection, string> = { ai: "/ai", data: "/data-and-marketing" };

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

/** The article's address on the site, e.g. /ai/<slug>. */
export const postPath = (post: { slug: string; tags?: string[] | null }) =>
  `${SECTION_PATH[sectionOf({ tags: post.tags ?? [] })]}/${post.slug}`;
