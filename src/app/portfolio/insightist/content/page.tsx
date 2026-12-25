import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import ContentBrowser from "@/components/portfolio/ContentBrowser";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { fetchContentCards } from "@/lib/insightist-content";
import { CONTENT_GROUP, CONTENT_PATH } from "@/lib/content-format";

export const revalidate = 300; // same freshness as /portfolio/insightist

const DESCRIPTION =
  "รวมคอนเทนต์ที่ Thank Thanedpol ทำกับ Insightist ทั้งข่าว AI สรุปรายงาน และวิธีใช้ AI ค้นจากพาดหัวหรือเลือกตามหมวดข่าวได้";

export const metadata: Metadata = {
  title: `${CONTENT_GROUP} ทั้งหมด | Thank Thanedpol`,
  description: DESCRIPTION,
  alternates: { canonical: CONTENT_PATH },
  openGraph: {
    title: `${CONTENT_GROUP} ทั้งหมด`,
    description: DESCRIPTION,
    url: CONTENT_PATH,
    type: "website",
    images: ["/opengraph-image"],
  },
};

/** Every Insightist content post, searchable and grouped by news category. */
export default async function InsightistContentPage() {
  const posts = await fetchContentCards();
  if (!posts.length) notFound();

  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd({
            slug: CONTENT_PATH.replace("/portfolio/", ""),
            title: CONTENT_GROUP,
            intro: DESCRIPTION,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Insightist", path: "/portfolio/insightist" },
            { name: CONTENT_GROUP, path: CONTENT_PATH },
          ]),
        ]}
      />
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="section-pad !pt-0">
          <Link
            href="/portfolio/insightist"
            className="font-mono text-xs uppercase tracking-wider text-cyan hover:text-ink"
          >
            ← กลับหน้า Insightist
          </Link>
          <h1 className="mt-4 font-display text-4xl font-bold md:text-5xl">
            <span className="text-gradient">{CONTENT_GROUP}</span>
          </h1>
          <p className="mt-4 max-w-2xl text-muted">{DESCRIPTION}</p>
          <ContentBrowser posts={posts} />
        </div>
      </main>
      <Footer />
    </>
  );
}
