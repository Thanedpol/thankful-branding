import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import AllLink from "@/components/admin/AllLink";
import AnalyticsBreakdown from "@/components/admin/AnalyticsBreakdown";
import AnalyticsDownload from "@/components/admin/AnalyticsDownload";
import AnalyticsRangePicker from "@/components/admin/AnalyticsRangePicker";
import ViewsChart from "@/components/admin/ViewsChart";
import { rangeQuery, resolveRange, safeRpc, thaiDayStart } from "@/lib/analytics-range";
import { loadAudience, shortList } from "@/lib/audience";
import { isSupabaseConfigured } from "@/lib/demo-data";
import { createAdminClient } from "@/lib/supabase/admin";
import type { RangeTotals } from "@/lib/types";

export const revalidate = 0;

/** The headline cards: the same whole Thai days as the range buttons below them. */
async function headline(admin: ReturnType<typeof createAdminClient>) {
  const until = new Date(thaiDayStart(-1).getTime() - 1).toISOString();
  const since = (from: string) =>
    safeRpc<RangeTotals[]>(admin, "blog_range_totals", { p_from: from, p_to: until }, []).then((r) => r[0]);
  const [all, today, week, month] = await Promise.all([
    since("2000-01-01T00:00:00Z"),
    ...[0, 6, 29].map((back) => since(thaiDayStart(back).toISOString())),
  ]);
  return [
    { label: "Total views", value: all?.total, hint: "ทั้งหมดที่บันทึกไว้" },
    { label: "Today", value: today?.total, hint: "ตั้งแต่เที่ยงคืน" },
    { label: "Last 7 days", value: week?.total, hint: "รวมวันนี้" },
    { label: "Last 30 days", value: month?.total, hint: "รวมวันนี้" },
    { label: "Unique visitors", value: month?.unique_visitors, hint: "30 วัน" },
  ];
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const r = resolveRange(sp);
  const query = rangeQuery(r.activeDays, sp);
  const all = `/admin/analytics/insights?${query}`;
  const admin = isSupabaseConfigured() ? createAdminClient() : null;
  // The same report as the full page and the downloads, so the numbers cannot differ.
  const [stats, report] = admin ? await Promise.all([headline(admin), loadAudience(admin, r)]) : [[], null];
  const top = report?.posts.slice(0, 10) ?? [];

  return (
    <div>
      <p className="eyebrow">// Analytics</p>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Blog Analytics</h1>
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
          self-hosted · privacy-first
        </span>
      </div>

      {!report && (
        <p className="mb-8 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-300">
          อ่านข้อมูลไม่สำเร็จ ลองโหลดหน้านี้ใหม่อีกครั้ง
        </p>
      )}

      {/* Headline counters (fixed standard windows) */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="glass p-5">
            <p className="font-display text-3xl font-bold text-gradient">
              {s.value === undefined ? "–" : Number(s.value).toLocaleString()}
            </p>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-muted">
              {s.label}
            </p>
            <p className="font-mono text-[10px] text-ink/30">{s.hint}</p>
          </div>
        ))}
      </div>

      {/* Range selector + trend chart */}
      <div className="mt-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <AnalyticsRangePicker activeDays={r.activeDays} from={sp.from} to={sp.to} />
          <AnalyticsDownload query={query} />
        </div>
        <div className="mt-4">
          <ViewsChart
            data={report?.series ?? []}
            bucket={r.bucket}
            label={r.label}
            totalInRange={report?.views}
            uniqueInRange={report?.readers}
          />
        </div>
      </div>

      {/* Top posts + breakdowns (all follow the selected range) */}
      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Top posts</h2>
            <AllLink href={`${all}#posts`} of="Top posts" />
          </div>
          <div className="glass divide-y divide-line/[0.06]">
            {top.length === 0 ? (
              <p className="p-6 font-mono text-sm text-muted">No views recorded yet.</p>
            ) : (
              top.map((p, i) => (
                <div key={p.slug || i} className="flex items-center gap-4 p-4">
                  <span className="w-5 shrink-0 text-center font-mono text-sm text-cyan/50">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={p.path || all}
                      target="_blank"
                      className="block truncate font-body hover:text-cyan"
                    >
                      {p.label}
                    </Link>
                    <p className="font-mono text-[11px] text-ink/40">
                      {p.total.toLocaleString()} all-time
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-lg font-bold text-gradient">
                    {p.views.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
          <p className="mt-2 font-mono text-[10px] text-ink/30">
            {top.length < (report?.posts.length ?? 0)
              ? `10 อันดับแรกจาก ${report!.posts.length} บทความที่มีคนเปิดในช่วง ${r.label}`
              : `ทุกบทความที่มีคนเปิดในช่วง ${r.label}`}
          </p>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <AnalyticsBreakdown title="Top referrers" rows={shortList(report?.sources ?? [])} allHref={`${all}#referrers`} />
          <AnalyticsBreakdown title="Top countries" rows={shortList(report?.countries ?? [])} allHref={`${all}#countries`} />
        </div>
      </div>
    </div>
  );
}
