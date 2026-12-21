import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BlogList from "@/components/BlogList";
import LatestNews from "@/components/LatestNews";
import DonateBox from "@/components/DonateBox";
import Reveal from "@/components/Reveal";
import T from "@/components/T";
import JsonLd from "@/components/JsonLd";
import { blogListJsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { createPublicClient } from "@/lib/supabase/public";
import {
  isSupabaseConfigured,
  demoBlogPreviews,
  demoProfile,
} from "@/lib/demo-data";
import type { BlogPreview, SiteProfile } from "@/lib/types";

// ISR: served from cache for instant navigation, regenerated at most once a
// minute (so scheduled posts appear promptly). Admin edits call revalidatePath
// ("/blog") for immediate freshness — see refreshPublic() in admin/actions.ts.
export const revalidate = 60;

const TITLE = "ข่าว AI และรีวิว AI ภาษาไทย — บล็อก Thankful";
const DESCRIPTION =
  "ข่าว AI และรีวิว AI ทั้งไทยและต่างประเทศ เล่าเป็นภาษาไทยให้เข้าใจง่าย โดยคุณแต้ง Thank Thanedpol Influencer สาย AI จากช่อง Thankful";
// Own canonical: without it the page inherits the layout's "/" and tells
// search engines it is a copy of the home page.
export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/blog" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/blog", type: "website" },
};

export default async function BlogIndex() {
  let list: BlogPreview[];
  let profile: Pick<SiteProfile, "social_links"> | null;

  if (isSupabaseConfigured()) {
    const supabase = createPublicClient();
    const [{ data: posts }, { data: prof }] = await Promise.all([
      supabase
        .from("blog_previews")
        .select("*")
        .order("published_at", { ascending: false }),
      supabase.from("site_profile").select("social_links").eq("id", 1).single(),
    ]);
    list = (posts as BlogPreview[]) ?? [];
    profile = prof as Pick<SiteProfile, "social_links"> | null;
  } else {
    list = demoBlogPreviews;
    profile = { social_links: demoProfile.social_links };
  }

  return (
    <>
      <JsonLd
        data={[
          blogListJsonLd(list),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
          ]),
        ]}
      />
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="section-pad !py-0">
          <Reveal>
            <p className="eyebrow"><T k="blog.eyebrow" /></p>
            <h1 className="font-display text-4xl font-bold md:text-5xl text-gradient">
              <T k="blogPage.heading" />
            </h1>
            <p className="mt-4 max-w-2xl text-muted">
              <T k="blogPage.subtitle" />
            </p>
          </Reveal>

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
            <div className="min-w-0">
              <BlogList posts={list} withSidebar />
            </div>
            {/* Same rail as a post: Donate scrolls away, Latest News stays sticky. */}
            <div className="space-y-6 lg:mt-10">
              <DonateBox list />
              <LatestNews posts={list.slice(0, 5)} />
            </div>
          </div>
        </div>
      </main>
      <Footer social={profile?.social_links} />
    </>
  );
}
