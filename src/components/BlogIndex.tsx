import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BlogList from "@/components/BlogList";
import BlogTabs from "@/components/BlogTabs";
import LatestNews from "@/components/LatestNews";
import DonateBox from "@/components/DonateBox";
import Reveal from "@/components/Reveal";
import T from "@/components/T";
import JsonLd from "@/components/JsonLd";
import { blogListJsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { DATA_MARKETING_TAG, SECTION_PATH, sectionOf, type BlogSection } from "@/lib/blog-sections";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, demoBlogPreviews, demoProfile } from "@/lib/demo-data";
import type { BlogPreview, SiteProfile } from "@/lib/types";

/** The article list of one blog section: /ai or /data-and-marketing. */
export default async function BlogIndex({ section }: { section: BlogSection }) {
  let all: BlogPreview[];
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
    all = (posts as BlogPreview[]) ?? [];
    profile = prof as Pick<SiteProfile, "social_links"> | null;
  } else {
    all = demoBlogPreviews;
    profile = { social_links: demoProfile.social_links };
  }

  const list = all.filter((p) => sectionOf(p) === section);
  const path = SECTION_PATH[section];
  const text = section === "data" ? "dataPage" : "blogPage";

  return (
    <>
      <JsonLd
        data={[
          blogListJsonLd(
            list,
            section === "data"
              ? {
                  path,
                  name: DATA_MARKETING_TAG,
                  description:
                    "บทความ Data & Marketing ภาษาไทย เล่าข่าวข้อมูลและการตลาดจากตัวเลขจริง พร้อมมุมการตลาดและแหล่งข้อมูลที่เปิดตรวจสอบได้",
                }
              : undefined
          ),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: section === "data" ? DATA_MARKETING_TAG : "Blog", path },
          ]),
        ]}
      />
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="section-pad !py-0">
          <Reveal>
            <p className="eyebrow"><T k="blog.eyebrow" /></p>
            <h1 className="font-display text-4xl font-bold md:text-5xl text-gradient">
              <T k={`${text}.heading`} />
            </h1>
            <p className="mt-4 max-w-2xl text-muted">
              <T k={`${text}.subtitle`} />
            </p>
            <BlogTabs current={section} />
          </Reveal>

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
            <div className="min-w-0">
              <BlogList posts={list} basePath={path} withSidebar />
            </div>
            {/* Same rail as a post: Donate scrolls away, Latest News stays sticky. */}
            <div className="space-y-6 lg:mt-10">
              <DonateBox list />
              {/* Data & Marketing lists only its own articles here; /ai shows the newest of both. */}
              <LatestNews posts={(section === "data" ? list : all).slice(0, 5)} allHref={path} />
            </div>
          </div>
        </div>
      </main>
      <Footer social={profile?.social_links} />
    </>
  );
}
