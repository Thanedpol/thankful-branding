import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { rangeDays, resolveRange } from "@/lib/analytics-range";
import { DAYS, duration, HEAVY, HOURS, loadAudience, percent, type AudienceReport, type Tally } from "@/lib/audience";
import { FINISHED } from "@/lib/reading";
import { loadSearch } from "@/lib/search-console";
import type { SearchReport } from "@/lib/search-insight";
import { buildAudiencePdf } from "@/lib/audience-pdf";
import { SITE_URL } from "@/lib/seo";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/demo-data";
import { buildXlsx, type Cell, type Sheet } from "@/lib/xlsx";

export const dynamic = "force-dynamic";

const TYPES = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  pdf: "application/pdf",
};

/** Downloads the audience report of the chosen range: ?format=xlsx (default), csv or pdf. */
export async function GET(request: NextRequest) {
  await requireAdmin();
  if (!isSupabaseConfigured()) return new Response("Not available in demo mode", { status: 503 });

  const q = request.nextUrl.searchParams;
  const r = resolveRange({
    range: q.get("range") ?? undefined,
    from: q.get("from") ?? undefined,
    to: q.get("to") ?? undefined,
  });
  const { from, to } = rangeDays(r);
  const wanted = q.get("format");
  const format = wanted === "csv" || wanted === "pdf" ? wanted : "xlsx";
  const [report, search] = await Promise.all([
    loadAudience(createAdminClient(), r),
    format === "csv" ? ({ status: "off" } as const) : loadSearch(from, to), // a .csv has no place for it
  ]);
  if (!report) return new Response("อ่านข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง", { status: 502 });

  const body =
    format === "csv"
      ? toCsv([...detailRows(report), ...closingRows(report)])
      : format === "pdf"
        ? await buildAudiencePdf(report, search, from, to)
        : buildXlsx(sheetsOf(report, search, from, to));

  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": `attachment; filename="thankful-audience_${from}_${to}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
}

const detailRows = (r: AudienceReport): Cell[][] => [
  ["วันที่", "เวลา (น.)", "บทความ", "หมวด", "กลุ่มความสนใจ", "ช่องทาง", "เว็บที่มา", "ประเทศ", "จังหวัด", "อุปกรณ์", "ยอดอ่าน"],
  ...r.detail.map((d) => [d.date, d.time, d.title, d.section, d.group, d.channel, d.source, d.country, d.province, d.device, d.views]),
];

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

const findingRows = (r: AudienceReport): Cell[][] => [
  ...r.insights.map((t, i): Cell[] => [`ข้อสรุป ${i + 1}`, t]),
  ...r.actions.map((a, i): Cell[] => [`ควรทำต่อ ${i + 1}`, `${a.title} (${a.why})`]),
];

/** Under the CSV table, after an empty row: a spreadsheet then still sees the table as ending above it. */
const closingRows = (r: AudienceReport): Cell[][] => (r.insights.length ? [[], ...findingRows(r)] : []);

/** The byte order mark makes Excel read Thai correctly. */
function toCsv(rows: Cell[][]): Buffer {
  const cell = (v: Cell) => {
    if (typeof v === "number") return String(v);
    // The source site is sent by the visitor's browser: keep a spreadsheet from running it as a formula.
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return Buffer.from("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n", "utf8");
}

function readingSheets({ reading: d }: AudienceReport): Sheet[] {
  if (!d?.visits) return [];
  return [
    {
      name: "การอ่าน",
      widths: [70, 16, 16, 20, 20, 34],
      filter: true,
      rows: [
        ["บทความ", "ครั้งที่วัดได้", "อ่านจนจบ %", "เวลาอ่านค่ากลาง", "เป็นวินาที", "กดต่อมากที่สุด"],
        ...d.posts.map((p) => [p.label, p.visits, p.finished, duration(p.seconds), p.seconds, p.next]),
      ],
    },
    {
      name: "อ่านถึงไหนและไปไหนต่อ",
      widths: [28, 40, 14, 20],
      rows: [
        ["เรื่อง", "รายการ", "ครั้ง", "% ของที่วัดได้"],
        ...d.depth.map((p): Cell[] => ["อ่านถึงไหน", p.percent === FINISHED ? "อ่านจนจบ" : `ถึง ${p.percent}%`, p.visits, percent(p.visits, d.visits)]),
        ...d.targets.map((t): Cell[] => ["ไปไหนต่อ", t.label, t.visits, percent(t.visits, d.visits)]),
        ...d.devices.map((x): Cell[] => ["อุปกรณ์", x.label, x.visits, percent(x.visits, d.visits)]),
      ],
    },
  ];
}

function searchSheet(s: SearchReport): Sheet[] {
  if (s.status !== "ok" || !s.queries.length) return [];
  return [
    {
      name: "คำค้นจาก Google",
      widths: [60, 12, 16, 14, 16],
      filter: true,
      rows: [
        ["คำค้น", "คลิก", "ครั้งที่แสดง", "กดเข้า %", "อันดับเฉลี่ย"],
        ...s.queries.map((q) => [q.label, q.clicks, q.impressions, percent(q.clicks, q.impressions), q.position]),
      ],
    },
  ];
}

function sheetsOf(r: AudienceReport, search: SearchReport, from: string, to: string): Sheet[] {
  const share = (t: Tally) => percent(t.views, r.views);
  const tally = (name: string, head: string, rows: Tally[]): Sheet => ({
    name,
    widths: [40, 14, 14, 18],
    filter: true,
    rows: [[head, "ยอดอ่าน", "ผู้อ่าน", "% ของยอดอ่าน"], ...rows.map((t) => [t.label, t.views, t.readers, share(t)])],
  });
  return [
    {
      name: "สรุป",
      widths: [28, 90],
      rows: [
        ["หัวข้อ", "ผล"],
        ["ช่วงเวลา", `${from} ถึง ${to}`],
        ["ยอดอ่าน", r.views],
        ["ผู้อ่าน", r.readers],
        ["อาจไม่ใช่ผู้อ่านจริง", `${r.heavy} ครั้ง จากคนที่เปิด ${HEAVY} บทความขึ้นไปในวันเดียว อาจเป็นการตรวจเว็บหรือบอต นับรวมอยู่ในทุกตัวเลข`],
        ...findingRows(r),
        ["กลุ่มความสนใจคืออะไร", "ประเมินจากหัวข้อบทความที่เปิดอ่าน เว็บไซต์ไม่ได้เก็บอายุ เพศ หรืออาชีพ"],
        ["นับผู้อ่านอย่างไร", "นับไม่ซ้ำภายในวันเดียวกัน คนเดิมที่กลับมาวันอื่นนับใหม่"],
        ["ไม่ทราบที่มาคืออะไร", "พิมพ์ที่อยู่เว็บเอง เปิดจากบุ๊กมาร์ก หรือกดจากแอปที่ไม่ส่งข้อมูลต้นทาง"],
        ["เวลาในไฟล์", "เวลาประเทศไทย"],
        ...(r.truncated ? [["หมายเหตุ", "ข้อมูลยาวเกินกำหนด ไฟล์นี้มีเฉพาะ 50,000 ครั้งล่าสุด"]] : []),
      ],
    },
    {
      name: "กลุ่มความสนใจ",
      widths: [34, 14, 14, 18, 60, 32, 34],
      filter: true,
      rows: [
        ["กลุ่ม", "ยอดอ่าน", "ผู้อ่าน", "% ของยอดอ่าน", "บทความที่อ่านมากสุด", "ช่องทางหลัก", "ช่วงที่อ่านมากสุด"],
        ...r.groups.map((g) => [g.label, g.views, g.readers, share(g), g.topPost, g.topChannel, g.bestTime]),
      ],
    },
    {
      name: "บทความ",
      widths: [70, 14, 14, 18, 34, 32, 60],
      filter: true,
      rows: [
        ["บทความ", "ยอดอ่าน", "ผู้อ่าน", "หมวด", "กลุ่มความสนใจ", "ช่องทางหลัก", "ลิงก์"],
        ...r.posts.map((p) => [p.label, p.views, p.readers, p.section, p.group, p.topChannel, p.path && SITE_URL + p.path]),
      ],
    },
    ...readingSheets(r),
    ...searchSheet(search),
    tally("ช่องทาง", "ช่องทาง", r.channels),
    {
      name: "ช่องทางกับกลุ่ม",
      widths: [34, ...r.groups.map(() => 20)],
      rows: [["ช่องทาง", ...r.groups.map((g) => g.label)], ...r.channels.map((c, i): Cell[] => [c.label, ...r.matrix[i]])],
    },
    tally("เว็บที่มา", "เว็บที่มา", r.sources),
    {
      name: "วันและเวลา",
      widths: [16, ...DAYS.map(() => 13), 12],
      shade: `B2:H${HOURS.length + 1}`,
      rows: [
        ["เวลา (น.)", ...DAYS, "รวม"],
        ...HOURS.map((label, h): Cell[] => {
          const row = r.hours.map((day) => day[h]);
          return [label, ...row, sum(row)];
        }),
        ["รวม", ...r.hours.map(sum), r.views],
      ],
    },
    tally("ประเทศ", "ประเทศ", r.countries),
    ...(r.provinces.length ? [tally("จังหวัด", "จังหวัด", r.provinces)] : []),
    tally("รายวัน", "วันที่", r.daily),
    { name: "ข้อมูลละเอียด", widths: [14, 20, 70, 18, 34, 32, 26, 18, 20, 16, 14], filter: true, rows: detailRows(r) },
  ];
}
