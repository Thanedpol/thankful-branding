import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import EventCard from "@/components/portfolio/EventCard";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { CONTENT_GROUP, CONTENT_PATH } from "@/lib/insightist-content";
import { fetchCollectionStrict } from "@/lib/portfolio-collections";

export const revalidate = 300; // same freshness as /portfolio/insightist

const DESCRIPTION = "รวมคอนเทนต์ทั้งหมดที่ Thank Thanedpol ทำกับ Insightist";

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

/** Every post in the "Content Insightist" category. */
export default async function InsightistContentPage() {
  const c = await fetchCollectionStrict("insightist");
  const events = c?.data.groups?.find((g) => g.name === CONTENT_GROUP)?.events ?? [];
  if (!events.length) notFound();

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
          <span className="tag mt-5 inline-block !border-cyan/40 !text-cyan">
            {events.length} โพสต์
          </span>
          <div className="mt-10 grid gap-4 pb-24 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e, i) => (
              <EventCard key={(e.slug || e.url) + i} e={e} collection="insightist" />
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
