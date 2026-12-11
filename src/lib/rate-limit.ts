/**
 * Small in-memory sliding-window limiter.
 *
 * Per server instance only: on Vercel several instances can run at once, so
 * this slows an attacker down rather than giving a hard global guarantee.
 * Endpoints that need a hard cap pair it with a check against the database
 * (see /api/contact). It needs no table, no SQL and no extra service.
 */
const hits = new Map<string, number[]>();
const MAX_KEYS = 5000;

/** Records one attempt for `key`; true when it is over `limit` within `windowMs`. */
export function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > MAX_KEYS) {
    // Drop the oldest keys so a flood of distinct IPs can't grow memory forever.
    for (const k of hits.keys()) {
      hits.delete(k);
      if (hits.size <= MAX_KEYS / 2) break;
    }
  }
  return recent.length > limit;
}

/** Forget a key (e.g. after a successful login). */
export function clearRateLimit(key: string) {
  hits.delete(key);
}

/** Best-effort client IP behind Vercel's proxy. */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return (
    fwd?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
