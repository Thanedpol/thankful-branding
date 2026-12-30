import { createAdminClient } from "@/lib/supabase/admin";
import type { Bucket } from "@/lib/types";

// Shared analytics helpers used by the site-wide dashboard and the per-post one.

export const DAY_MS = 86_400_000;
export const PRESET_DAYS = [1, 7, 14, 30, 90, 180, 365];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Pick a sensible bucket granularity for a span (in days). */
export function bucketFor(spanDays: number): Bucket {
  if (spanDays <= 2) return "hour";
  if (spanDays <= 45) return "day";
  if (spanDays <= 183) return "week";
  return "month";
}

/** Label for the chart header. */
export function rangeLabel(days: number | null, from?: string, to?: string): string {
  if (days === null) return `${from} ถึง ${to}`;
  return days === 1 ? "วันนี้" : `${days} วันล่าสุด`;
}

const THAI = 7 * 3_600_000;
/** Midnight in Thailand at the start of the day that is `back` days ago. */
export function thaiDayStart(back = 0): Date {
  const day = new Date(Date.now() + THAI).toISOString().slice(0, 10);
  return new Date(Date.parse(day) - THAI - back * DAY_MS);
}

/** The chosen range as a query string, to carry it to another analytics page. */
export const rangeQuery = (days: number | null, sp: { from?: string; to?: string }) =>
  days === null ? `from=${sp.from}&to=${sp.to}` : `range=${days}`;

/** The range as two dates in Thai time, for file names and for Google. */
export function rangeDays(r: ResolvedRange): { from: string; to: string } {
  const day = (d: Date) => new Date(d.getTime() + THAI).toISOString().slice(0, 10);
  return { from: day(r.fromDate), to: day(r.toDate) };
}

export interface ResolvedRange {
  activeDays: number | null;
  fromDate: Date;
  toDate: Date;
  spanDays: number;
  bucket: Bucket;
  label: string;
  fromISO: string;
  toISO: string;
}

/**
 * Turn ?range=/?from=&to= search params into a concrete window + bucket. Every
 * range is whole days in Thai time, today included, so the same choice gives the
 * same views on every page and in every file.
 */
export function resolveRange(sp: {
  range?: string;
  from?: string;
  to?: string;
}): ResolvedRange {
  let activeDays: number | null;
  let fromDate: Date;
  let toDate: Date;

  if (sp.from && sp.to && DATE_RE.test(sp.from) && DATE_RE.test(sp.to) && sp.from <= sp.to) {
    activeDays = null;
    fromDate = new Date(`${sp.from}T00:00:00.000+07:00`);
    toDate = new Date(`${sp.to}T23:59:59.999+07:00`);
  } else {
    activeDays = PRESET_DAYS.includes(Number(sp.range)) ? Number(sp.range) : 7;
    fromDate = thaiDayStart(activeDays - 1);
    toDate = new Date(thaiDayStart(-1).getTime() - 1);
  }

  const spanDays = (toDate.getTime() - fromDate.getTime()) / DAY_MS;
  const bucket = bucketFor(spanDays);
  return {
    activeDays,
    fromDate,
    toDate,
    spanDays,
    bucket,
    label: rangeLabel(activeDays, sp.from, sp.to),
    fromISO: fromDate.toISOString(),
    toISO: toDate.toISOString(),
  };
}

/** Any RPC failure (incl. "migration not run") → fallback, never throws. */
export async function safeRpc<T>(
  admin: ReturnType<typeof createAdminClient>,
  fn: string,
  params: Record<string, unknown>,
  fallback: T
): Promise<T> {
  try {
    const { data, error } = await admin.rpc(fn, params);
    if (error) {
      console.error(`[analytics] ${fn} failed`, error.message);
      return fallback;
    }
    return (data as T) ?? fallback;
  } catch (e) {
    console.error(`[analytics] ${fn} threw`, e);
    return fallback;
  }
}
