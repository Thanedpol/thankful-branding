import Link from "next/link";
import AnalyticsDownload from "@/components/admin/AnalyticsDownload";
import AnalyticsRangePicker from "@/components/admin/AnalyticsRangePicker";
import AudienceExplorer from "@/components/admin/AudienceExplorer";
import { requireAdmin } from "@/lib/admin-auth";
import { rangeQuery, resolveRange } from "@/lib/analytics-range";
import { loadAudience } from "@/lib/audience";
import { isSupabaseConfigured } from "@/lib/demo-data";
import { createAdminClient } from "@/lib/supabase/admin";

export const revalidate = 0;

/** Everything behind the short lists on /admin/analytics: posts, referrers and countries as charts. */
export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const r = resolveRange(sp);
  const query = rangeQuery(r.activeDays, sp);
  const report = isSupabaseConfigured() ? await loadAudience(createAdminClient(), r.fromISO, r.toISO) : null;

  return (
    <div>
      <Link href={`/admin/analytics?${query}`} className="text-sm text-cyan/80 hover:text-cyan">
        ← Blog Analytics
      </Link>
      <h1 className="mb-6 mt-4 font-display text-3xl font-bold">ข้อมูลผู้อ่านทั้งหมด</h1>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <AnalyticsRangePicker activeDays={r.activeDays} from={sp.from} to={sp.to} />
        <AnalyticsDownload query={query} />
      </div>
      {report ? (
        // The row-by-row detail is only for the downloads.
        <AudienceExplorer report={{ ...report, detail: [] }} query={query} />
      ) : (
        <p className="glass mt-8 p-6 text-sm text-muted">อ่านข้อมูลไม่สำเร็จ ลองโหลดหน้านี้ใหม่อีกครั้ง</p>
      )}
    </div>
  );
}
