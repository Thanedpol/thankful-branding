"use client";

import Link from "next/link";
import Reveal from "./Reveal";
import BlogCard from "./BlogCard";
import { useApp } from "@/components/providers/AppProvider";
import type { BlogPreview as BlogPreviewType } from "@/lib/types";
import type { Localized } from "@/lib/passages";

export default function BlogPreview({
  posts,
  intro,
}: {
  posts: BlogPreviewType[];
  intro?: Localized;
}) {
  const { t, locale } = useApp();
  return (
    <section id="blog" className="section-pad scroll-mt-20">
      {/* One frosted plate around the whole section: heading, link and cards. */}
      <div className="space-plate !p-4 sm:!p-6 lg:!p-8">
        <Reveal>
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{t("blog.eyebrow")}</p>
              <h2 className="font-display text-3xl font-bold md:text-4xl text-gradient">
                {t("blog.heading")}
              </h2>
              {intro && (
                <p
                  id="blog-summary"
                  className="mt-3 max-w-3xl leading-relaxed text-muted"
                >
                  {intro[locale as keyof Localized] ?? intro.th}
                </p>
              )}
            </div>
            <Link
              href="/blog"
              className="hidden rounded-full border border-cyan/30 bg-white/85 px-4 py-2 font-mono text-xs uppercase tracking-wider text-cyan backdrop-blur-md hover:text-ink dark:bg-[#050a18]/80 sm:block"
            >
              {t("blog.all")}
            </Link>
          </div>
        </Reveal>

        {posts.length === 0 ? (
          <p className="font-mono text-sm text-muted">{t("blog.empty")}</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, i) => (
              <Reveal key={post.id} delay={i * 80} className="h-full">
                <BlogCard post={post} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
