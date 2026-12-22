import shots from "./website-shots.json";
import type { Website } from "./websites";

/** The site's screenshot, versioned so a new one is never served from a cache.
 *  scripts/website-shots.mjs writes the versions. */
export function shotSrc(w: Website): string {
  const v = (shots as Record<string, { v?: string }>)[w.id]?.v;
  return v ? `${w.image}?v=${v}` : w.image;
}
