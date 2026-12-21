"use client";

import type { MouseEvent, ReactNode } from "react";
import { useT } from "@/components/providers/AppProvider";

/** Page numbers to show: always at most 7 slots, so the bar never changes
 *  width while paging. `null` is a gap ("…"). */
function pageSlots(page: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, null, total];
  if (page >= total - 3) return [1, null, total - 4, total - 3, total - 2, total - 1, total];
  return [1, null, page - 1, page, page + 1, null, total];
}

/**
 * Previous / page numbers / Next. Real links, so a page can be opened in a new
 * tab, shared or crawled; a plain click is handled in place by `onPage`.
 */
export default function Pagination({
  page,
  total,
  hrefFor,
  onPage,
  label,
}: {
  page: number;
  total: number;
  hrefFor: (page: number) => string;
  onPage: (page: number) => void;
  /** Names the bar for screen readers; defaults to the blog's. */
  label?: string;
}) {
  const t = useT();
  if (total <= 1) return null;

  const go = (n: number) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab / window
    e.preventDefault();
    onPage(n);
  };

  const step = (n: number, rel: "prev" | "next", label: ReactNode) => {
    const cls = "rounded-full border px-4 py-2 font-mono text-xs uppercase tracking-wider";
    return n < 1 || n > total ? (
      <span aria-disabled="true" className={`${cls} border-line/5 text-muted/40`}>
        {label}
      </span>
    ) : (
      <a
        href={hrefFor(n)}
        rel={rel}
        onClick={go(n)}
        className={`${cls} border-line/15 text-ink/90 transition-colors hover:border-cyan/40 hover:text-cyan`}
      >
        {label}
      </a>
    );
  };

  return (
    <nav
      aria-label={label ?? t("blog.page.label")}
      className="mt-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-4"
    >
      {step(page - 1, "prev", <>← {t("blog.page.prev")}</>)}
      <ul className="order-first flex w-full items-center justify-center gap-1 sm:order-none sm:w-auto">
        {pageSlots(page, total).map((n, i) => (
          <li key={n ?? `gap-${i}`} className="flex h-10 w-10 items-center justify-center font-mono text-sm">
            {n === null ? (
              <span aria-hidden className="text-muted">…</span>
            ) : (
              <a
                href={hrefFor(n)}
                onClick={go(n)}
                aria-label={`${t("blog.page.number")} ${n}`}
                aria-current={n === page ? "page" : undefined}
                className={`flex h-full w-full items-center justify-center rounded-full border tabular-nums transition-colors ${
                  n === page
                    ? "border-cyan/60 bg-cyan/15 text-cyan"
                    : "border-transparent text-muted hover:border-cyan/40 hover:text-cyan"
                }`}
              >
                {n}
              </a>
            )}
          </li>
        ))}
      </ul>
      {step(page + 1, "next", <>{t("blog.page.next")} →</>)}
    </nav>
  );
}
