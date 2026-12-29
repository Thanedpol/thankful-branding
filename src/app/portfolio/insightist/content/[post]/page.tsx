import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { LocalizedBody } from "@/components/BlogLocalized";
import { breadcrumbJsonLd, creativeWorkJsonLd } from "@/lib/seo";
import { safeDecode } from "@/lib/slugify";
import { fetchCollectionEvent } from "@/lib/portfolio-collections";
import { fmtNum, inlineEmojiImages, visibleSessions } from "@/lib/portfolio-sessions";
import { CONTENT_COLLECTION, contentDate } from "@/lib/insightist-content";
import { CONTENT_GROUP, CONTENT_PATH, thaiDate } from "@/lib/content-format";

export const revalidate = 300; // a picture or text added later shows within minutes

/** Hundreds of posts: each page is built on its first visit, then cached. */
export async function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ post: string }> };

async function load(params: Params["params"]) {
  const { post } = await params;
  const found = await fetchCollectionEvent(CONTENT_COLLECTION, safeDecode(post));
  if (!found) return null;
  const { e, group } = found;
  const full = visibleSessions(e).map((s) => s.body ?? "").join("<hr>");
  // A first paragraph "เขียนโดย …" or "เจ้าของ Content นี้ คือ … เป็นคนเขียน"
  // names the writer: shown under the headline in the owner's own words.
  const byline = full.match(/^\s*<p>(เขียนโดย|เจ้าของ Content นี้ คือ)\s+([^<]+?)(\s+เป็นคนเขียน)?\s*<\/p>/);
  const writer = byline && { lead: byline[1], name: byline[2].trim(), tail: byline[3] ?? "" };
  const body = byline ? full.slice(byline[0].length) : full;
  const text = body.replace(/<figure[\s\S]*?<\/figure>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return { e, group, body, writer, summary: text.slice(0, 155).trim(), date: contentDate(e.slug ?? "") };
}

/** "คุณ ก และทีม ข" is a person and a team; a plain name is one person. */
function authors(name: string) {
  const [person, team] = name.split(/\s*และทีม\s*/);
  return [
    { "@type": "Person", name: person.replace(/^คุณ/, "") },
    ...(team ? [{ "@type": "Organization", name: team }] : []),
  ];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await load(params);
  if (!p) return { title: "ไม่พบเนื้อหา — Thank Thanedpol" };
  const url = `${CONTENT_PATH}/${p.e.slug}`;
  return {
    title: `${p.e.title} | Insightist`,
    description: p.summary,
    alternates: { canonical: url },
    openGraph: {
      title: p.e.title,
      description: p.summary,
      url,
      type: "article",
      publishedTime: p.date,
      images: [p.e.image || "/opengraph-image"],
    },
  };
}

export default async function InsightistContentPost({ params }: Params) {
  const p = await load(params);
  if (!p) notFound();
  const { e, group, body, writer, summary, date } = p;
  const path = `${CONTENT_PATH}/${e.slug}`;
  const stats = [
    ["❤️", "รีแอกชัน", e.metrics?.reactions],
    ["💬", "คอมเมนต์", e.metrics?.comments],
    ["🔄", "แชร์", e.metrics?.shares],
  ] as const;

  return (
    <>
      <JsonLd
        data={[
          {
            ...creativeWorkJsonLd({
              title: e.title,
              path,
              description: summary,
              image: e.image,
              partOf: { name: CONTENT_GROUP, path: CONTENT_PATH },
            }),
            "@type": "Article",
            headline: e.title,
            articleSection: group,
            datePublished: date,
            ...(writer && { author: authors(writer.name), creator: undefined }),
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Insightist", path: "/portfolio/insightist" },
            { name: CONTENT_GROUP, path: CONTENT_PATH },
            { name: e.title, path },
          ]),
        ]}
      />
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="mx-auto max-w-3xl px-6 pb-24">
          <article className="reading-surface">
            <Link
              href={CONTENT_PATH}
              className="font-mono text-xs uppercase tracking-wider text-cyan hover:text-ink"
            >
              ← Content Insightist ทั้งหมด
            </Link>
            <p className="mt-5 flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
              <Link href={`${CONTENT_PATH}?cat=${encodeURIComponent(group)}`} className="tag hover:text-cyan">
                {group}
              </Link>
              {date && <time dateTime={date}>{thaiDate(date)}</time>}
              {stats.map(([icon, label, n]) => (n ? <span key={label} title={label}>{icon} {fmtNum(n)}</span> : null))}
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold leading-tight md:text-4xl">{e.title}</h1>
            {writer && (
              <p className="mt-4 text-sm text-muted">
                {writer.lead} <span className="font-medium text-ink">{writer.name}</span>
                {writer.tail}
              </p>
            )}
            {e.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={e.image}
                alt={e.title}
                className="mx-auto mt-8 block max-h-[85vh] w-auto max-w-full rounded-2xl"
              />
            )}
            {body.includes("blog-embed") ? (
              // Same player as the articles: other sites' embeds wait for a click.
              <LocalizedBody body={inlineEmojiImages(body)} className="prose-cyber mt-8" />
            ) : (
              <div
                className="prose-cyber mt-8"
                dangerouslySetInnerHTML={{ __html: inlineEmojiImages(body) }}
              />
            )}
            {e.url && (
              <a href={e.url} target="_blank" rel="noopener noreferrer" className="btn-neon mt-10">
                ดูโพสต์ Facebook →
              </a>
            )}
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
