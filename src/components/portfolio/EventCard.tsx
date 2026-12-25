import Link from "next/link";
import Image from "@/components/SmartImage";
import { eventHasContent, fmtNum, type EventItem } from "@/lib/portfolio-sessions";

/** One work in a portfolio list: opens its page here, or the Facebook post if it has none. */
export default function EventCard({ e, collection }: { e: EventItem; collection: string }) {
  const cover = e.image && (
    <div className="relative aspect-video w-full shrink-0 overflow-hidden">
      <Image
        src={e.image}
        alt={e.title}
        fill
        className="object-cover transition-transform duration-500 group-hover:scale-105"
        sizes="(max-width: 768px) 100vw, 33vw"
      />
    </div>
  );
  const inner = (label: string) => (
    <>
      {cover}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <p className="font-body font-medium leading-snug transition-colors group-hover:text-cyan">
            {e.title}
          </p>
          {e.metrics && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-muted">
              {fmtNum(e.metrics.reactions) && (
                <span title="รีแอกชัน">❤️ {fmtNum(e.metrics.reactions)}</span>
              )}
              {fmtNum(e.metrics.comments) && (
                <span title="คอมเมนต์">💬 {fmtNum(e.metrics.comments)}</span>
              )}
              {fmtNum(e.metrics.shares) && (
                <span title="แชร์">🔄 {fmtNum(e.metrics.shares)}</span>
              )}
            </div>
          )}
        </div>
        <span className="font-mono text-xs uppercase tracking-wider text-cyan group-hover:text-ink">
          {label}
        </span>
      </div>
    </>
  );

  // Prefer the cached flag from the per-event row; fall back
  // to computing it for inline/legacy data.
  const hasPage = e.hasContent ?? eventHasContent(e);
  if (hasPage && e.slug) {
    return (
      <Link
        href={`/portfolio/${collection}/${e.slug}`}
        className="glass glass-hover group flex h-full flex-col overflow-hidden"
      >
        {inner("อ่านเนื้อหา →")}
      </Link>
    );
  }
  return (
    <a
      href={e.url}
      target="_blank"
      rel="noopener noreferrer"
      className="glass glass-hover group flex h-full flex-col overflow-hidden"
    >
      {inner("ดูโพสต์ Facebook →")}
    </a>
  );
}
