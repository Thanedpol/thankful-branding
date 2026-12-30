import type { Metadata } from "next";
import Image from "@/components/SmartImage";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EmbedFrames from "@/components/EmbedFrames";
import T from "@/components/T";
import JsonLd from "@/components/JsonLd";
import BlogViewTracker from "@/components/BlogViewTracker";
import RelatedPosts from "@/components/RelatedPosts";
import LatestNews from "@/components/LatestNews";
import DonateBox from "@/components/DonateBox";
import { LocalizedTitle, LocalizedExcerpt, LocalizedBody } from "@/components/BlogLocalized";
import { articleFaqJsonLd, blogPostingJsonLd } from "@/lib/seo";
import { postPath, SECTION_PATH, sectionOf, type BlogSection } from "@/lib/blog-sections";
import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { getAllBlogPreviews, getSiteAuthorName } from "@/lib/blog-cache";
import {
  isSupabaseConfigured,
  demoBlogPosts,
  demoBlogPreviews,
  demoProfile,
} from "@/lib/demo-data";
import type { BlogPost, BlogPreview } from "@/lib/types";

/**
 * One article. Shared by /ai/[slug] and /data-and-marketing/[slug]; each of them
 * sets `revalidate = 0`, because a members-only body depends on who is logged in.
 * Everything that is the same for every visitor comes from lib/blog-cache.
 */
type ArticleParams = { params: Promise<{ slug: string }> };

/** The blog is single-author — the byline is the site owner's name. */
async function getAuthorName(): Promise<string> {
  if (!isSupabaseConfigured()) return demoProfile.name;
  try {
    return (await getSiteAuthorName()) || demoProfile.name;
  } catch {
    return demoProfile.name;
  }
}

/** All published previews (cached). Feeds related posts, the latest-news rail
 *  and metadata — one cached read instead of three queries per view. */
async function getPreviews(): Promise<BlogPreview[]> {
  if (!isSupabaseConfigured()) return demoBlogPreviews;
  try {
    return await getAllBlogPreviews();
  } catch {
    return [];
  }
}

// ─── Related-post ranking by content similarity (TF-IDF-lite) ────────────────
// Score other posts by shared meaningful terms across title + excerpt + tags,
// weighting rare/specific terms (e.g. "Gemini", "ByteDance", "Chef") far higher
// than common ones (e.g. "AI") so the results are actually on-topic — not just
// "shares the AI tag". Uses `blog_previews` (safe, published, no body).
const STOP = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "for", "on", "with", "is", "are",
  "was", "it", "this", "that", "at", "by", "from", "as", "be", "how", "why", "what",
  "who", "your", "you", "we", "our", "its", "new",
  "และ", "ที่", "ของ", "ใน", "เป็น", "การ", "ให้", "กับ", "จาก", "มี", "ได้", "ก็", "แต่",
  "หรือ", "จะ", "ว่า", "แล้ว", "นี้", "ด้วย", "ไป", "มา", "คือ", "เพื่อ", "ทั้ง", "อย่าง",
  "ต่อ", "โดย", "ก่อน", "ขึ้น", "ทุก", "แบบ", "ยัง",
]);

function tokenize(s: string): string[] {
  return (s || "")
    .toLowerCase()
    .replace(/<[^>]*>/g, " ")
    .split(/[^\p{L}\p{N}\p{M}]+/u) // keep Thai marks so Thai words stay intact
    .filter((t) => t.length >= 2 && !STOP.has(t) && !/^\d+$/.test(t));
}

/** Weighted term map for a post: tags strongest, then title, then excerpt. */
function termWeights(p: BlogPreview): Map<string, number> {
  const m = new Map<string, number>();
  const add = (text: string, w: number) => {
    for (const t of tokenize(text)) m.set(t, Math.max(m.get(t) ?? 0, w));
  };
  (p.tags ?? []).forEach((tag) => add(tag, 3));
  add(p.title ?? "", 2);
  add(p.excerpt ?? "", 1);
  return m;
}

function getRelatedPosts(slug: string, all: BlogPreview[]): BlogPreview[] {
  const docs = all.map((p) => ({ p, terms: termWeights(p) }));
  const cur = docs.find((d) => d.p.slug === slug);
  const others = docs.filter((d) => d.p.slug !== slug);
  if (!cur) return others.slice(0, 3).map((d) => d.p);

  // Document frequency → idf: a term shared by few posts is more meaningful.
  const df = new Map<string, number>();
  for (const d of docs) for (const t of d.terms.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const N = docs.length;
  const idf = (t: string) => Math.log((N + 1) / ((df.get(t) ?? 0) + 1)) + 1;

  // idf-weighted vector per post; rank by COSINE similarity so a post doesn't
  // rank high just for being long (cosine normalizes vector length).
  const vecOf = (terms: Map<string, number>) => {
    const v = new Map<string, number>();
    let sq = 0;
    for (const [t, w] of terms) {
      const x = w * idf(t);
      v.set(t, x);
      sq += x * x;
    }
    return { v, norm: Math.sqrt(sq) || 1 };
  };

  const curVec = vecOf(cur.terms);
  const scored = others.map((d) => {
    const cand = vecOf(d.terms);
    let dot = 0;
    for (const [t, x] of curVec.v) {
      const y = cand.v.get(t);
      if (y) dot += x * y;
    }
    return { p: d.p, score: dot / (curVec.norm * cand.norm) };
  });

  // Only genuinely similar posts — no padding with unrelated recent posts.
  return scored
    .filter((s) => s.score > 0.02)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.p);
}

/** Newest published posts for the "Latest News" side rail (excludes current).
 *  `all` is already newest-first. */
/** Newest posts for the side rail. A Data & Marketing article lists only its own
 *  section; an AI article lists the newest of both. */
function getLatestPosts(excludeSlug: string, section: BlogSection, all: BlogPreview[]): BlogPreview[] {
  return all
    .filter((p) => p.slug !== excludeSlug && (section !== "data" || sectionOf(p) === "data"))
    .slice(0, 5);
}

async function getPreviewBySlug(slug: string): Promise<BlogPreview | null> {
  const cached = (await getPreviews()).find((p) => p.slug === slug);
  if (cached || !isSupabaseConfigured()) return cached ?? null;
  // Not in the cached list (e.g. published seconds ago): ask the database.
  const { data } = await createPublicClient()
    .from("blog_previews")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  return (data as BlogPreview | null) ?? null;
}

export async function articleMetadata({ params }: ArticleParams): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPreviewBySlug(slug);
  if (!p) return { title: "Post not found — Thank Thanedpol" };
  return {
    title: `${p.title} — Thank Thanedpol`,
    description: p.excerpt ?? undefined,
    alternates: { canonical: postPath(p) },
    openGraph: {
      title: p.title,
      description: p.excerpt ?? undefined,
      type: "article",
      url: postPath(p),
      siteName: "Thankful",
      locale: "th_TH",
      publishedTime: p.published_at ?? undefined,
      authors: ["Thank Thanedpol"],
      tags: p.tags,
      images: p.cover_image_url ? [p.cover_image_url] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: p.title,
      description: p.excerpt ?? undefined,
      images: p.cover_image_url ? [p.cover_image_url] : undefined,
    },
  };
}

export default async function ArticlePage({ params, section }: ArticleParams & { section: BlogSection }) {
  const { slug } = await params;
  // Opened under the other section (its tag changed): send readers to its address.
  const inSection = (p: { slug: string; tags: string[] }) => {
    if (sectionOf(p) !== section) permanentRedirect(postPath(p));
  };

  // Demo fallback (no Supabase configured): public posts render fully,
  // the member-only post shows the locked gate.
  if (!isSupabaseConfigured()) {
    const demoPost = demoBlogPosts[slug];
    if (demoPost) {
      inSection(demoPost);
      const all = await getPreviews();
      const related = getRelatedPosts(slug, all);
      const latest = getLatestPosts(slug, section, all);
      return (
        <PublishedPost
          post={demoPost}
          memberBody={demoPost.member_body ?? null}
          authorName={demoProfile.name}
          related={related}
          latest={latest}
        />
      );
    }
    const demoPrev = demoBlogPreviews.find((p) => p.slug === slug);
    if (demoPrev) return <LockedPost preview={demoPrev} />;
    notFound();
  }

  // No auth.getUser() here: it only verified the user with an extra Auth round
  // trip and its result was never used. The query below already carries the
  // visitor's token (supabase-js refreshes an expired one from the cookie's
  // refresh token on its own), so RLS sees the same member either way.
  const supabase = await createClient();

  // RLS returns the full row only if the post is public OR the user is logged in.
  const { data: full } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  const post = full as BlogPost | null;

  // Locked: post exists but body withheld (member-only + not logged in).
  if (!post) {
    const { data: preview } = await supabase
      .from("blog_previews")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (!preview) notFound();
    inSection(preview as BlogPreview);
    return <LockedPost preview={preview as BlogPreview} />;
  }
  inSection(post);

  // Members-only continuation (RLS returns it only for logged-in members;
  // anonymous visitors get null and see the gate). Tolerant pre-migration.
  // Runs alongside the cached reads instead of before them.
  const memberBodyP: Promise<string | null> = post.has_member_content
    ? Promise.resolve(
        supabase
          .from("blog_member_content")
          .select("member_body")
          .eq("post_id", post.id)
          .maybeSingle()
      ).then(
        ({ data: mc }) =>
          (mc as { member_body: string | null } | null)?.member_body ?? null
      )
    : Promise.resolve(null);

  const [memberBody, authorName, all] = await Promise.all([
    memberBodyP,
    getAuthorName(),
    getPreviews(),
  ]);
  const related = getRelatedPosts(slug, all);
  const latest = getLatestPosts(slug, section, all);
  return (
    <PublishedPost
      post={post}
      memberBody={memberBody}
      authorName={authorName}
      related={related}
      latest={latest}
    />
  );
}

function PublishedPost({
  post,
  memberBody = null,
  authorName,
  related = [],
  latest = [],
}: {
  post: BlogPost;
  memberBody?: string | null;
  authorName: string;
  related?: BlogPreview[];
  latest?: BlogPreview[];
}) {
  const views = post.view_count ?? 0;
  const faq = articleFaqJsonLd(post);
  return (
    <>
      <JsonLd data={faq ? [blogPostingJsonLd(post), faq] : blogPostingJsonLd(post)} />
      <BlogViewTracker slug={post.slug} />
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-24 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
          <article className="reading-surface mx-auto w-full min-w-0 max-w-3xl">
          <Link
            href={SECTION_PATH[sectionOf(post)]}
            className="font-mono text-xs uppercase tracking-wider text-cyan hover:text-ink"
          >
            <T k={sectionOf(post) === "data" ? "blog.backData" : "blog.back"} />
          </Link>

          <div className="mt-6 flex flex-wrap gap-2">
            {post.tags.map((t) => (
              <span key={t} className="tag">
                {t}
              </span>
            ))}
            {!post.is_public && (
              <span className="tag !border-purple/40 !text-purple"><T k="blog.members" /></span>
            )}
          </div>

          <LocalizedTitle title={post.title} translations={post.translations} />
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-muted">
            <span className="text-ink/80">
              <T k="blog.by" />{" "}
              <Link href="/about" rel="author" className="hover:text-cyan hover:underline">
                {authorName}
              </Link>
            </span>
            {post.published_at && (
              <>
                <span className="text-line/30" aria-hidden>·</span>
                <time dateTime={post.published_at}>
                  {new Date(post.published_at).toLocaleString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                    timeZone: "Asia/Bangkok",
                  })}{" "}
                  น.
                </time>
              </>
            )}
            <span className="text-line/30" aria-hidden>·</span>
            <span className="inline-flex items-center gap-1.5 text-cyan/90">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              {views.toLocaleString()} <T k="blog.views" />
            </span>
          </div>

          {post.cover_image_url && (
            <div className="relative mt-8 aspect-video w-full overflow-hidden rounded-2xl">
              <Image
                src={post.cover_image_url}
                alt={post.title}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 768px"
                priority
              />
            </div>
          )}

          <LocalizedBody body={post.body ?? ""} translations={post.translations} />

          {post.has_member_content &&
            (memberBody ? (
              <section className="mt-12">
                <div className="mb-6 flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-purple px-2.5 py-1 font-mono text-xs uppercase tracking-wider text-white">
                    ⬡ <T k="blog.member.heading" />
                  </span>
                  <span className="h-px flex-1 bg-purple/25" />
                </div>
                <LocalizedBody className="prose-cyber" body={memberBody} />
              </section>
            ) : (
              <MemberGate path={postPath(post)} />
            ))}
          </article>

          {/* Side rail: Donate scrolls away with the page, Latest News stays sticky. */}
          <div className="space-y-6">
            <DonateBox />
            <LatestNews posts={latest} allHref={SECTION_PATH[sectionOf(post)]} />
          </div>
        </div>

        <RelatedPosts posts={related} />
      </main>
      <EmbedFrames />
      <Footer />
    </>
  );
}

/** Compact gate shown to non-members when a post has a members-only section. */
function MemberGate({ path }: { path: string }) {
  return (
    <div className="glass relative mt-12 overflow-hidden p-8 text-center">
      <div className="absolute inset-0 bg-radial-fade" />
      <div className="relative">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-purple/40 bg-purple/10 text-xl text-purple">
          ⬡
        </div>
        <h2 className="font-display text-lg font-bold">
          <T k="blog.member.gate.title" />
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          <T k="blog.member.gate.body" />
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/login?redirect=${path}`} className="btn-neon">
            <T k="blog.locked.login" />
          </Link>
          <Link href={`/register?redirect=${path}`} className="btn-ghost">
            <T k="blog.locked.register" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function LockedPost({ preview }: { preview: BlogPreview }) {
  const path = postPath(preview);
  return (
    <>
      <JsonLd data={blogPostingJsonLd(preview)} />
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="mx-auto max-w-3xl px-6 pb-24">
        <article className="reading-surface">
          <Link
            href={SECTION_PATH[sectionOf(preview)]}
            className="font-mono text-xs uppercase tracking-wider text-cyan hover:text-ink"
          >
            <T k="blog.back" />
          </Link>

          <span className="mt-6 inline-block tag !border-purple/40 !text-purple">
            <T k="blog.locked.tag" />
          </span>
          <LocalizedTitle title={preview.title} translations={preview.translations} />

          {preview.cover_image_url && (
            <div className="relative mt-8 aspect-video w-full overflow-hidden rounded-2xl">
              <Image
                src={preview.cover_image_url}
                alt={preview.title}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 768px"
              />
            </div>
          )}

          <LocalizedExcerpt
            excerpt={preview.excerpt ?? ""}
            translations={preview.translations}
            className="mt-10 text-lg leading-relaxed text-muted"
          />

          {/* Lock gate */}
          <div className="glass relative mt-8 overflow-hidden p-10 text-center">
            <div className="absolute inset-0 bg-radial-fade" />
            <div className="relative">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-purple/40 bg-purple/10 text-2xl text-purple">
                ⬡
              </div>
              <h2 className="font-display text-xl font-bold">
                <T k="blog.locked.title" />
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                <T k="blog.locked.body" />
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href={`/login?redirect=${path}`}
                  className="btn-neon"
                >
                  <T k="blog.locked.login" />
                </Link>
                <Link
                  href={`/register?redirect=${path}`}
                  className="btn-ghost"
                >
                  <T k="blog.locked.register" />
                </Link>
              </div>
            </div>
          </div>
        </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
