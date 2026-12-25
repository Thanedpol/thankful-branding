"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import ContentCard from "./ContentCard";
import type { ContentCardData } from "@/lib/insightist-content";

const PAGE = 24;
const ALL = "ทั้งหมด";

/** The list of every content post: search by headline, filter by category, load more. */
export default function ContentBrowser({ posts }: { posts: ContentCardData[] }) {
  const [cat, setCat] = useState(ALL);
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const query = useDeferredValue(q.trim().toLowerCase());

  const cats = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of posts) n.set(p.category, (n.get(p.category) ?? 0) + 1);
    return [[ALL, posts.length] as const, ...[...n].sort((a, b) => b[1] - a[1])];
  }, [posts]);

  // ?cat=AI News opens the page on that category, so a filtered list can be shared.
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("cat");
    if (c && posts.some((p) => p.category === c)) setCat(c);
  }, [posts]);

  function pick(c: string) {
    setCat(c);
    setShown(PAGE);
    const url = new URL(window.location.href);
    if (c === ALL) url.searchParams.delete("cat");
    else url.searchParams.set("cat", c);
    window.history.replaceState(window.history.state, "", url);
  }

  const list = useMemo(
    () =>
      posts.filter(
        (p) => (cat === ALL || p.category === cat) && (!query || p.title.toLowerCase().includes(query))
      ),
    [posts, cat, query]
  );

  return (
    <div className="mt-8 pb-24">
      <label className="block max-w-xl">
        <span className="sr-only">ค้นหาจากพาดหัว</span>
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(PAGE);
          }}
          placeholder="ค้นหาจากพาดหัว เช่น Claude"
          className="w-full rounded-lg border border-line/15 bg-space/60 px-4 py-3 text-base text-ink placeholder:text-muted focus:border-cyan focus:outline-none"
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="หมวดข่าว">
        {cats.map(([c, n]) => (
          <button
            key={c}
            type="button"
            aria-pressed={cat === c}
            onClick={() => pick(c)}
            className={`min-h-10 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
              cat === c
                ? "border-cyan bg-cyan/15 text-cyan"
                : "border-line/15 text-muted hover:border-cyan/50 hover:text-ink"
            }`}
          >
            {c} <span className="font-mono text-xs opacity-70">{n}</span>
          </button>
        ))}
      </div>

      <p className="mt-6 text-sm text-muted" aria-live="polite">
        {list.length ? `พบ ${list.length} โพสต์` : "ไม่พบโพสต์ที่ตรงกับคำค้น ลองคำที่สั้นลงหรือเลือกหมวด ทั้งหมด"}
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, shown).map((p) => (
          <ContentCard key={p.slug} p={p} />
        ))}
      </div>
      {shown < list.length && (
        <div className="mt-10 text-center">
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn-neon">
            แสดงเพิ่ม (เหลือ {list.length - shown} โพสต์)
          </button>
        </div>
      )}
    </div>
  );
}
