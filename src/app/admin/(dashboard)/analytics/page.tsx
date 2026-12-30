import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/demo-data";
import ViewsChart from "@/components/admin/ViewsChart";
import AnalyticsRangePicker from "@/components/admin/AnalyticsRangePicker";
import AudienceExplorer from "@/components/admin/AudienceExplorer";
import AnalyticsBreakdown from "@/components/admin/AnalyticsBreakdown";
import { demoSeries, resolveRange, safeRpc } from "@/lib/analytics-range";
import { loadAudience, type AudienceReport } from "@/lib/audience";
import type {
  BlogViewTotals,
  SeriesPoint,
  RangeTotals,
  TopPost,
  DimensionCount,
} from "@/lib/types";

export const revalidate = 0;

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const r = resolveRange(sp);
  const { activeDays, fromDate, toDate, bucket, label, fromISO, toISO } = r;

  // ── Fetch ─────────────────────────────────────────────────────────────────
  let totals: BlogViewTotals = { total: 0, today: 0, last7: 0, last30: 0, unique30: 0 };
  let series: SeriesPoint[] = [];
  let rangeTotals: RangeTotals = { total: 0, unique_visitors: 0 };
  let top: TopPost[] = [];
  let referrers: DimensionCount[] = [];
  let countries: DimensionCount[] = [];
  let audience: AudienceReport | null = null;
  let notMigrated = false;

  if (isSupabaseConfigured()) {
    const admin = createAdminClient();
    const [totalsRows, seriesRows, rangeRows, topRows, refRows, countryRows, report] = await Promise.all([
      safeRpc<BlogViewTotals[]>(admin, "blog_view_totals", {}, []),
      safeRpc<SeriesPoint[]>(admin, "blog_views_series", { p_from: fromISO, p_to: toISO, p_bucket: bucket }, []),
      safeRpc<RangeTotals[]>(admin, "blog_range_totals", { p_from: fromISO, p_to: toISO }, []),
      safeRpc<TopPost[]>(admin, "blog_top_posts_range", { p_from: fromISO, p_to: toISO, lim: 10 }, []),
      safeRpc<DimensionCount[]>(admin, "blog_views_by_referrer_range", { p_from: fromISO, p_to: toISO, lim: 8 }, []),
      safeRpc<DimensionCount[]>(admin, "blog_views_by_country_range", { p_from: fromISO, p_to: toISO, lim: 8 }, []),
      loadAudience(admin, fromISO, toISO),
    ]);
    totals = totalsRows[0] ?? totals;
    series = seriesRows;
    rangeTotals = rangeRows[0] ?? rangeTotals;
    top = topRows;
    referrers = refRows;
    countries = countryRows;
    audience = report;
    // A working series function always zero-fills ≥1 bucket; empty ⇒ not migrated.
    notMigrated = series.length === 0;
  } else {
    // Demo — synthesize a believable dataset so the page is fully reviewable.
    series = demoSeries(fromDate, toDate, bucket);
    const sum = series.reduce((a, d) => a + d.views, 0);
    rangeTotals = { total: sum, unique_visitors: Math.round(sum * 0.62) };
    totals = {
      total: sum + 3120,
      today: series[series.length - 1]?.views ?? 0,
      last7: Math.round(sum * 0.3),
      last30: sum,
      unique30: Math.round(sum * 0.62),
    };
    top = [
      { post_id: "b1", title: "Why Agents Beat Pipelines", slug: "why-agents-beat-pipelines", views: 512, total: 1284 },
      { post_id: "b3", title: "Designing Interfaces for the Year 2049", slug: "interfaces-2049", views: 331, total: 842 },
      { post_id: "b2", title: "The Hidden Cost of Context Windows", slug: "hidden-cost-of-context-windows", views: 208, total: 511 },
    ];
    referrers = [
      { label: "google.com", views: 486 },
      { label: "Direct / unknown", views: 312 },
      { label: "facebook.com", views: 174 },
      { label: "x.com", views: 121 },
      { label: "linkedin.com", views: 63 },
    ];
    countries = [
      { label: "TH", views: 742 },
      { label: "US", views: 214 },
      { label: "SG", views: 96 },
      { label: "GB", views: 58 },
      { label: "JP", views: 41 },
    ];
  }

  const query = activeDays === null ? `from=${sp.from}&to=${sp.to}` : `range=${activeDays}`;
  const stats = [
    { label: "Total views", value: totals.total, hint: "all time" },
    { label: "Today", value: totals.today, hint: "so far" },
    { label: "Last 7 days", value: totals.last7, hint: "rolling" },
    { label: "Last 30 days", value: totals.last30, hint: "rolling" },
    { label: "Unique visitors", value: totals.unique30, hint: "30 days" },
  ];

  return (
    <div>
      <p className="eyebrow">// Analytics</p>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Blog Analytics</h1>
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
          self-hosted · privacy-first
        </span>
      </div>

      {notMigrated && (
        <div className="mb-8 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 font-mono text-xs leading-relaxed text-amber-300">
          ⚠ ยังไม่พบฟังก์ชันช่วงเวลา — รัน <code>supabase/add-analytics-ranges.sql</code> ใน
          Supabase SQL Editor เพื่อเปิดใช้การเลือกช่วงเวลา (1 วัน / 7 / 14 วัน / 3 / 6 เดือน / 1 ปี / กำหนดเอง)
        </div>
      )}

      {/* Headline counters (fixed standard windows) */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="glass p-5">
            <p className="font-display text-3xl font-bold text-gradient">
              {s.value.toLocaleString()}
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
          <AnalyticsRangePicker activeDays={activeDays} from={sp.from} to={sp.to} />
          {audience && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted">ดาวน์โหลดช่วงนี้</span>
              {["xlsx", "csv"].map((format) => (
                <a
                  key={format}
                  href={`/admin/analytics/export?format=${format}&${query}`}
                  download
                  className="rounded-lg border border-line/10 px-3 py-1.5 font-mono text-ink transition-colors hover:border-cyan/40 hover:text-cyan"
                >
                  .{format}
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="mt-4">
          <ViewsChart
            data={series}
            bucket={bucket}
            label={label}
            totalInRange={rangeTotals.total}
            uniqueInRange={rangeTotals.unique_visitors}
          />
        </div>
      </div>

      {audience ? (
        <AudienceExplorer report={{ ...audience, detail: [] }} query={query} />
      ) : (
      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h2 className="mb-4 font-display text-lg font-bold">Top posts</h2>
          <div className="glass divide-y divide-line/[0.06]">
            {top.length === 0 ? (
              <p className="p-6 font-mono text-sm text-muted">No views recorded yet.</p>
            ) : (
              top.map((p, i) => (
                <div key={p.post_id} className="flex items-center gap-4 p-4">
                  <span className="w-5 shrink-0 text-center font-mono text-sm text-cyan/50">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/ai/${p.slug}`}
                      target="_blank"
                      className="block truncate font-body hover:text-cyan"
                    >
                      {p.title}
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
            Ranked by views in {label}.
          </p>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <AnalyticsBreakdown title="Top referrers" rows={referrers} />
          <AnalyticsBreakdown title="Top countries" rows={countries} />
        </div>
      </div>
      )}
    </div>
  );
}
