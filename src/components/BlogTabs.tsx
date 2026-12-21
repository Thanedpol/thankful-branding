import Link from "next/link";
import T from "@/components/T";
import { SECTION_PATH, type BlogSection } from "@/lib/blog-sections";

const TABS: { section: BlogSection; key: string }[] = [
  { section: "ai", key: "blog.cat.ai" },
  { section: "data", key: "nav.dataMarketing" },
];

/** Switches between the blog's two sections. */
export default function BlogTabs({ current }: { current: BlogSection }) {
  return (
    <nav aria-label="หมวดบทความ" className="mt-8 flex gap-8 border-b border-line/15">
      {TABS.map((tab) => {
        const on = tab.section === current;
        return (
          <Link
            key={tab.section}
            href={SECTION_PATH[tab.section]}
            aria-current={on ? "page" : undefined}
            className={`-mb-px border-b-2 py-3 font-display text-lg font-semibold transition-colors ${
              on ? "border-cyan text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <T k={tab.key} />
          </Link>
        );
      })}
    </nav>
  );
}
