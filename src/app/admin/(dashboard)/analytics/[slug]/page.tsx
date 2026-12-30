import { requireAdmin } from "@/lib/admin-auth";
import { safeDecode } from "@/lib/slugify";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/demo-data";
import ViewsChart from "@/components/admin/ViewsChart";
import AnalyticsRangePicker from "@/components/admin/AnalyticsRangePicker";
import AnalyticsBreakdown from "@/components/admin/AnalyticsBreakdown";
import { resolveRange } from "@/lib/analytics-range";
import { loadAudience, shortList } from "@/lib/audience";
import { postPath } from "@/lib/blog-sections";

export const revalidate = 0;

export default async function PostAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const r = resolveRange(sp);
  if (!isSupabaseConfigured()) notFound();

  const admin = createAdminClient();
  const { data } = await admin.from("blog_posts").select("id, title, slug, tags, view_count").eq("slug", safeDecode(slug)).maybeSingle();
  if (!data) notFound();
  const post = data as { id: string; title: string; slug: string; tags: string[] | null; view_count: number | null };
  const report = await loadAudience(admin, r, post.id);

  const stats = [
    { label: "Total views", value: post.view_count ?? 0, hint: "all time" },
    { label: `Views · ${r.label}`, value: report?.views ?? 0, hint: "in range" },
    { label: "Unique visitors", value: report?.readers ?? 0, hint: "in range" },
  ];

  return (
    <div>
      <Link
        href="/admin/analytics"
        className="font-mono text-xs uppercase tracking-wider text-cyan/70 hover:text-cyan"
      >
        ← Blog Analytics
      </Link>

      <p className="eyebrow mt-4">// Post analytics</p>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <h1 className="max-w-3xl font-display text-2xl font-bold leading-snug md:text-3xl">
          {post.title}
        </h1>
        <Link
          href={postPath(post)}
          target="_blank"
          className="shrink-0 font-mono text-xs uppercase tracking-wider text-muted hover:text-cyan"
        >
          ดูโพสต์ ↗
        </Link>
      </div>

      {!report && (
        <p className="mb-8 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-300">
          อ่านข้อมูลไม่สำเร็จ ลองโหลดหน้านี้ใหม่อีกครั้ง
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="glass p-5">
            <p className="font-display text-3xl font-bold text-gradient">
              {s.value.toLocaleString()}
            </p>
            <p className="mt-2 truncate font-mono text-[11px] uppercase tracking-wider text-muted">
              {s.label}
            </p>
            <p className="font-mono text-[10px] text-ink/30">{s.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <AnalyticsRangePicker activeDays={r.activeDays} from={sp.from} to={sp.to} />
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

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <AnalyticsBreakdown title="Top referrers" rows={shortList(report?.sources ?? [])} />
        <AnalyticsBreakdown title="Top countries" rows={shortList(report?.countries ?? [])} />
      </div>
    </div>
  );
}
