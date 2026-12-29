/**
 * Where to send someone after login. The value comes from the address bar, so
 * only a plain path on this site is accepted: "//evil.com", "@evil.com" and the
 * like fall back.
 */
export function safeNext(value: string | null | undefined, fallback: string): string {
  return value && /^\/(?![/\\])[^\\\s]*$/.test(value) ? value : fallback;
}
