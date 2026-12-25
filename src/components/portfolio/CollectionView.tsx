import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Reveal from "@/components/Reveal";
import type { PortfolioCollection } from "@/lib/types";
import { inlineEmojiImages } from "@/lib/portfolio-sessions";
import type { ContentCardData } from "@/lib/insightist-content";
import { CONTENT_GROUP, CONTENT_PATH } from "@/lib/content-format";
import ContentCard from "./ContentCard";
import EventCard from "./EventCard";

/** Newest posts of the content category shown here; the rest are one click away. */
const CONTENT_PREVIEW = 6;

/** Full portfolio collection page — renders a stories layout (Snobby-style) or
 *  a grouped-events layout (Insightist-style) from the same data shape. Shared
 *  by the fixed pages and the dynamic /portfolio/[collection] route. */
export default function CollectionView({
  c,
  content = [],
}: {
  c: PortfolioCollection;
  /** Insightist content posts, previewed under their own heading. */
  content?: ContentCardData[];
}) {
  const stories = c.data.stories;
  const groups = c.data.groups;
  const total = groups
    ? groups.filter((g) => !g.popular).reduce((n, g) => n + g.events.length, 0)
    : 0;

  return (
    <>
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="section-pad !pt-0">
          <Reveal>
            <Link
              href="/#portfolio"
              className="font-mono text-xs uppercase tracking-wider text-cyan hover:text-ink"
            >
              ← ผลงานทั้งหมด
            </Link>
            {c.category && <span className="mt-4 inline-block tag">{c.category}</span>}
            <h1 className="mt-3 font-display text-4xl font-bold md:text-5xl">
              <span className="text-gradient">{c.title}</span>
            </h1>
            {c.tagline && <p className="mt-4 max-w-2xl text-lg text-muted">{c.tagline}</p>}
            {c.intro && (
              <div
                className="prose-cyber mt-3 max-w-2xl"
                dangerouslySetInnerHTML={{ __html: inlineEmojiImages(c.intro) }}
              />
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {c.tags.map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
              {groups && (
                <span className="tag !border-cyan/40 !text-cyan">{total} งาน</span>
              )}
            </div>
          </Reveal>

          {/* Stories layout */}
          {stories && (
            <div className="mt-12 grid gap-6 pb-24 sm:grid-cols-2 lg:grid-cols-3">
              {stories.map((s, i) => (
                <Reveal key={i} delay={i * 70} className="h-full">
                  <div className="glass glass-hover flex h-full flex-col p-6">
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-cyan/30 bg-cyan/10 font-display text-lg font-bold text-cyan">
                      {i + 1}
                    </div>
                    {s.title && (
                      <h3 className="mb-2 font-display text-lg font-bold">{s.title}</h3>
                    )}
                    <div
                      className="prose-cyber flex-1"
                      dangerouslySetInnerHTML={{ __html: inlineEmojiImages(s.detail) }}
                    />
                    <div className="mt-5">
                      {s.youtubeUrl ? (
                        <a
                          href={s.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-neon w-full"
                        >
                          ▶ ดูบน YouTube
                        </a>
                      ) : (
                        <span className="inline-flex w-full items-center justify-center rounded-lg border border-line/10 px-6 py-3 font-mono text-xs uppercase tracking-wider text-muted">
                          วิดีโอเร็วๆ นี้
                        </span>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}

          {/* Grouped-events layout */}
          {groups && (
            <div className="mt-12 space-y-12 pb-24">
              {groups.map((group, gi) => {
                const isContent = c.slug === "insightist" && group.name === CONTENT_GROUP;
                return (
                <Reveal key={group.name + gi} delay={gi * 60}>
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <h2 className="font-display text-xl font-bold text-cyan">
                      {group.popular && <span className="text-purple">★ </span>}
                      {group.name}
                      <span className="ml-2 font-mono text-xs text-muted">
                        ({group.events.length + (isContent ? content.length : 0)})
                      </span>
                    </h2>
                    {isContent && (
                      <Link href={CONTENT_PATH} className="btn-ghost shrink-0 !px-4 !py-2">
                        ทั้งหมด →
                      </Link>
                    )}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {group.events.map((e, ei) => (
                      <EventCard key={(e.slug || e.url) + ei} e={e} collection={c.slug} />
                    ))}
                    {isContent &&
                      content.slice(0, CONTENT_PREVIEW).map((p) => <ContentCard key={p.slug} p={p} />)}
                  </div>
                </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
