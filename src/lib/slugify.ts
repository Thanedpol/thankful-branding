/** URL slug that keeps Unicode letters (Thai included), numbers, and dashes. */
export function slugify(s: string): string {
  return (s || "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}\p{M}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

/**
 * decodeURIComponent that never throws. A malformed URL ("/portfolio/a%") made
 * the raw call throw a URIError, which surfaced as a 500 instead of a 404; the
 * undecodable text is returned as-is so it simply matches nothing.
 */
export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
