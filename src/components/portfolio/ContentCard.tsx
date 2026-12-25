import Link from "next/link";
import type { ContentCardData } from "@/lib/insightist-content";
import { CONTENT_PATH, thaiDate, thumbOf } from "@/lib/content-format";
import { fmtNum } from "@/lib/portfolio-sessions";

/** One content post. The artwork carries the headline, so it is shown whole (4:5). */
export default function ContentCard({ p }: { p: ContentCardData }) {
  const stats = [
    ["❤️", "รีแอกชัน", p.metrics?.reactions],
    ["💬", "คอมเมนต์", p.metrics?.comments],
    ["🔄", "แชร์", p.metrics?.shares],
  ] as const;
  return (
    <Link
      href={`${CONTENT_PATH}/${p.slug}`}
      prefetch={false}
      className="glass glass-hover group flex h-full flex-col overflow-hidden"
    >
      <div className="relative aspect-[4/5] w-full shrink-0 overflow-hidden bg-black">
        {p.image ? (
          // Already web-sized, so the image optimizer (and its quota) is skipped.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbOf(p.image)}
            alt={p.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full flex-col justify-end bg-gradient-to-b from-cyan/10 to-purple/20 p-5">
            <p className="font-display text-xl font-bold leading-snug text-white">{p.title}</p>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted">
          <span className="text-cyan">{p.category}</span>
          {p.date && <time dateTime={p.date}>{thaiDate(p.date)}</time>}
        </p>
        {p.image && (
          <h3 className="line-clamp-3 font-body text-base font-medium leading-snug transition-colors group-hover:text-cyan">
            {p.title}
          </h3>
        )}
        <p className="mt-auto flex flex-wrap gap-x-3 font-mono text-xs text-muted">
          {stats.map(([icon, label, n]) => (n ? <span key={label} title={label}>{icon} {fmtNum(n)}</span> : null))}
        </p>
      </div>
    </Link>
  );
}
