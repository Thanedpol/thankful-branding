import type { MetadataRoute } from "next";
import { SITE_URL, ABOUT_UPDATED, LEGAL_UPDATED } from "@/lib/seo";
import { WEBSITES_CHECKED } from "@/lib/websites";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, demoBlogPreviews } from "@/lib/demo-data";
import { COLLECTION_SLUGS, getCollectionEventSlugs } from "@/lib/portfolio-collections";
import { fetchContentCards } from "@/lib/insightist-content";
import { CONTENT_PATH } from "@/lib/content-format";
import { listPublishedProducts } from "@/lib/shop-queries";
import type { BlogPreview } from "@/lib/types";
import { postPath } from "@/lib/blog-sections";

export const revalidate = 3600;

// Cookie-free anon reads → this route stays statically renderable / ISR-cached,
// so crawlers (Googlebot) get a fast, always-available sitemap instead of a
// per-request dynamic render that can time out and report "Couldn't fetch".
async function getPosts(): Promise<BlogPreview[]> {
  if (!isSupabaseConfigured()) return demoBlogPreviews;
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("blog_previews")
    .select("*")
    .order("published_at", { ascending: false });
  return (data as BlogPreview[]) ?? [];
}

/** Every portfolio event sub-page that has content (e.g. /portfolio/insightist/<slug>). */
async function getPortfolioEventRoutes(): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = [];
  for (const slug of COLLECTION_SLUGS) {
    const eventSlugs = await getCollectionEventSlugs(slug);
    for (const eventSlug of eventSlugs) {
      routes.push({
        // Percent-encode the (often Thai) event slug so every <loc> is a
        // spec-compliant ASCII URL — some sitemap parsers reject raw UTF-8.
        url: `${SITE_URL}/portfolio/${slug}/${encodeURIComponent(eventSlug)}`,
        changeFrequency: "monthly",
        priority: 0.5,
      });
    }
  }
  return routes;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/ai`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/shop`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/about`, lastModified: new Date(ABOUT_UPDATED), changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/press-kit`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/sponsor`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/work`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/ai-tools`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/data-and-marketing`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/websites`, lastModified: new Date(WEBSITES_CHECKED), changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/naqid`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacy`, lastModified: new Date(LEGAL_UPDATED), changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms`, lastModified: new Date(LEGAL_UPDATED), changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/portfolio/snobby-story`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/portfolio/insightist`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/portfolio/insightist/content`, changeFrequency: "weekly", priority: 0.6 },
  ];

  const posts = await getPosts();
  const postRoutes: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${SITE_URL}${postPath(p)}`,
    lastModified: p.published_at ? new Date(p.published_at) : undefined,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const products = await listPublishedProducts();
  const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${SITE_URL}/shop/${p.slug}`,
    lastModified: new Date(p.updated_at),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const eventRoutes = await getPortfolioEventRoutes();
  const contentRoutes: MetadataRoute.Sitemap = (await fetchContentCards()).map((p) => ({
    url: `${SITE_URL}${CONTENT_PATH}/${encodeURIComponent(p.slug)}`,
    lastModified: p.date ? new Date(p.date) : undefined,
    changeFrequency: "yearly",
    priority: 0.4,
  }));

  return [...staticRoutes, ...postRoutes, ...productRoutes, ...eventRoutes, ...contentRoutes];
}
