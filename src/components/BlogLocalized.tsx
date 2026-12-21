"use client";

import { useEffect, useMemo, useRef } from "react";
import { runVizFigures } from "@/lib/viz";
import { useApp } from "@/components/providers/AppProvider";
import type { BlogTranslations } from "@/lib/types";

type Field = "title" | "excerpt" | "body";

/** Pick a translated field for the active locale, falling back to the source. */
function useLocalized(
  source: string,
  translations: BlogTranslations | undefined,
  field: Field
): string {
  const { locale } = useApp();
  if (locale === "th" || !translations) return source;
  const tr = translations[locale as "en" | "zh"];
  const value = tr?.[field];
  return value && value.trim() ? value : source;
}

/** Localized <h1> title for a blog post/preview. */
export function LocalizedTitle({
  title,
  translations,
  className = "mt-4 font-display text-4xl/[1.5] font-bold md:text-5xl/[1.5]",
}: {
  title: string;
  translations?: BlogTranslations;
  className?: string;
}) {
  return <h1 className={className}>{useLocalized(title, translations, "title")}</h1>;
}

/** Localized excerpt paragraph (locked-post teaser). */
export function LocalizedExcerpt({
  excerpt,
  translations,
  className,
}: {
  excerpt: string;
  translations?: BlogTranslations;
  className?: string;
}) {
  return <p className={className}>{useLocalized(excerpt, translations, "excerpt")}</p>;
}

/** Localized rich-text body (HTML). */
export function LocalizedBody({
  body,
  translations,
  className = "prose-cyber mt-10",
}: {
  body: string;
  translations?: BlogTranslations;
  className?: string;
}) {
  const html = useLocalized(body, translations, "body");
  const ref = useRef<HTMLDivElement>(null);
  // The same object while the HTML is the same: given a new one, React writes the
  // body again on any re-render (a theme switch, say) and wipes running charts
  // and playing videos.
  const inner = useMemo(() => ({ __html: html }), [html]);
  // Charts pasted as code run in sandboxed frames built here, in the browser.
  useEffect(() => (ref.current ? runVizFigures(ref.current) : undefined), [html]);
  return <div ref={ref} className={className} dangerouslySetInnerHTML={inner} />;
}
