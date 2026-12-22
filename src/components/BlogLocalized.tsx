"use client";

import { useEffect, useMemo, useRef } from "react";
import { runVizFigures } from "@/lib/viz";
import { useApp, useT } from "@/components/providers/AppProvider";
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

/** Players that leave no cookies until played: YouTube's no-cookie host and
 *  our own video files. Every other embed waits for the reader to ask. */
const COOKIE_FREE = new Set(["youtube", "video"]);
const PROVIDER_NAME: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  facebook: "Facebook",
  "facebook-post": "Facebook",
  twitter: "X",
  vimeo: "Vimeo",
  spotify: "Spotify",
  soundcloud: "SoundCloud",
  dailymotion: "Dailymotion",
  loom: "Loom",
  streamable: "Streamable",
  gdrive: "Google Drive",
  canva: "Canva",
};

/** Third-party players arrive without a src, so they set no cookies (PDPA)
 *  until the reader presses the button that runGatedEmbeds() adds. */
function gateEmbeds(html: string): string {
  return html.replace(
    /<div class="blog-embed blog-embed-([\w-]+)"([^>]*)>([\s\S]*?)<\/div>/g,
    (whole, provider: string, attrs: string, inner: string) =>
      COOKIE_FREE.has(provider) || !/<iframe\b/.test(inner)
        ? whole
        : `<div class="blog-embed blog-embed-${provider} embed-gated" data-gated="${provider}"${attrs}>${inner.replace(
            /(<iframe\b[^>]*?)\ssrc="/,
            '$1 data-src="'
          )}</div>`
  );
}

function runGatedEmbeds(root: HTMLElement, label: (provider: string) => string) {
  root.querySelectorAll<HTMLElement>(".embed-gated").forEach((box) => {
    if (box.querySelector(".embed-gate")) return;
    const frame = box.querySelector("iframe");
    const src = frame?.getAttribute("data-src");
    if (!frame || !src) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "embed-gate";
    button.textContent = label(PROVIDER_NAME[box.dataset.gated ?? ""] ?? "เว็บภายนอก");
    button.onclick = () => {
      frame.src = src;
      frame.removeAttribute("data-src");
      box.classList.remove("embed-gated");
      button.remove();
    };
    box.append(button);
  });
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
  const t = useT();
  const raw = useLocalized(body, translations, "body");
  const html = useMemo(() => gateEmbeds(raw), [raw]);
  const ref = useRef<HTMLDivElement>(null);
  // The same object while the HTML is the same: given a new one, React writes the
  // body again on any re-render (a theme switch, say) and wipes running charts
  // and playing videos.
  const inner = useMemo(() => ({ __html: html }), [html]);
  // Charts pasted as code run in sandboxed frames built here, in the browser.
  useEffect(() => (ref.current ? runVizFigures(ref.current) : undefined), [html]);
  useEffect(() => {
    if (ref.current) runGatedEmbeds(ref.current, (p) => t("embed.gated").replace("{p}", p));
  }, [html, t]);
  return <div ref={ref} className={className} dangerouslySetInnerHTML={inner} />;
}
