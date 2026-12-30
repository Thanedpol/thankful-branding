import type { createAdminClient } from "@/lib/supabase/admin";
import { postPath, sectionOf } from "@/lib/blog-sections";
import type { Bucket, SeriesPoint } from "@/lib/types";
import { DEVICES, FINISHED, TARGETS, type Device, type Target } from "@/lib/reading";
import { THAI_PROVINCES } from "@/lib/thai-provinces";

/**
 * Who reads the blog, worked out from what they read. The view log holds no age,
 * gender or job, so a "group" here means the interest behind the article: each
 * post belongs to one group by its tags. Admin only; visitor hashes are used for
 * counting and never leave this file.
 */

// ─── Interest groups ─────────────────────────────────────────────────────────
export const GROUPS = {
  business: "เจ้าของธุรกิจและสตาร์ทอัพ",
  marketing: "คนทำการตลาดและข้อมูล",
  tools: "คนใช้ AI ในงานและชีวิตประจำวัน",
  tech: "คนสนใจโมเดล AI และหุ่นยนต์",
  org: "คนทำงานองค์กรและผู้บริหาร",
  education: "นักศึกษาและคนในวงการศึกษา",
  news: "คนตามข่าว AI",
  science: "คนสนใจวิทยาศาสตร์",
} as const;
export type GroupKey = keyof typeof GROUPS;

// First match wins, so the specific subjects come before the broad ones.
const RULES: [GroupKey, RegExp][] = [
  ["science", /^(sci\b.*|science|วิทยาศาสตร์|astronomy|ดาราศาสตร์|quantum\b.*|earth|paleontology)$/i],
  ["education", /^((ai )?การศึกษา|ธรรมศาสตร์|มหาวิทยาลัย|เด็กจบใหม่|เด็กไทย)$/i],
  ["marketing", /^(data & marketing|marketing|crm|cdp|ai content|content creator)$/i],
  ["org", /^(bdi\b.*|the story thailand\b.*|event to grasp|the secret sauce|ai governance|report)$/i],
  ["news", /^(ข่าว ai|ai ฉับไว news|ข่าวเทคโนโลยี)$/i],
  ["tech", /^(ai ภาษาไทย|ai ถอดเสียง|ai เสียงพูด|robot.*|หุ่นยนต์|humanoid|physical ai|embodied ai|open-source|deepseek|moonshot ai|cyber|agents?|infrastructure)$/i],
  ["tools", /^(ดูดวง ai|กล้องวงจรปิด ai|ai วิดีโอ|ai ฟรี)$/i],
  ["business", /^(ai startup\b.*|startup.*|ai ค้าปลีก|retail|e-commerce.*|business|ระดมทุน|ai transformation)$/i],
  ["tools", /^(claude.*|chatgpt|openai|anthropic|gemini.*|google|ชีวิตติด ai|ai video|vdo|canva|mcp|codex.*|genspark|perplexity|higgsfield|bytedance|samsung|rookie to realize)$/i],
];

export function groupOf(tags: string[] | null | undefined): GroupKey {
  const clean = (tags ?? []).map((t) => t.trim());
  return RULES.find(([, re]) => clean.some((t) => re.test(t)))?.[0] ?? "news";
}

// ─── Channels ────────────────────────────────────────────────────────────────
const CHANNELS: [string, RegExp][] = [
  ["AI แชต (ChatGPT, Perplexity ฯลฯ)", /chatgpt|openai|perplexity|claude\.ai|gemini\.google|copilot/],
  ["อีเมล", /^mail\.|outlook\.|^email$/],
  ["Facebook", /facebook|^fb(\.|$)/],
  ["Instagram", /instagram|^ig$/],
  ["TikTok", /tiktok/],
  ["YouTube", /youtu\.?be|^yt$/],
  ["LINE", /(^|\.)line\.me|^line$/],
  ["X, LinkedIn และโซเชียลอื่น", /^t\.co$|twitter|(^|\.)x\.com|linkedin|lnkd|threads|reddit|pantip/],
  ["ค้นหา (Google, Bing ฯลฯ)", /google\.|bing\.|yahoo\.|duckduckgo/],
];
export const DIRECT = "เข้าตรงหรือไม่ทราบที่มา";

export function channelOf(host: string | null | undefined): string {
  const h = (host ?? "").toLowerCase();
  if (!h) return DIRECT;
  return CHANNELS.find(([, re]) => re.test(h))?.[0] ?? "เว็บไซต์อื่น";
}

// ─── Time, always in Thailand ────────────────────────────────────────────────
export const DAYS = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"];
export const DAYPARTS = ["เช้า 05-11 น.", "กลางวัน 11-17 น.", "ค่ำ 17-22 น.", "ดึก 22-05 น."];
/** "00.00-01.00" … "23.00-00.00", for the downloads. */
export const HOURS = Array.from({ length: 24 }, (_, h) =>
  [h, (h + 1) % 24].map((x) => `${String(x).padStart(2, "0")}.00`).join("-")
);

function bangkok(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000);
  const h = d.getUTCHours();
  return {
    date: d.toISOString().slice(0, 10),
    day: (d.getUTCDay() + 6) % 7,
    hour: h,
    part: h >= 5 && h < 11 ? 0 : h >= 11 && h < 17 ? 1 : h >= 17 && h < 22 ? 2 : 3,
  };
}

const regionNames = new Intl.DisplayNames(["th"], { type: "region" });
function countryName(code: string | null) {
  if (!code) return "ไม่ทราบ";
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

// ─── The report ──────────────────────────────────────────────────────────────
interface ViewRow {
  id: number;
  viewed_at: string;
  post_id: string;
  slug: string;
  referrer: string | null;
  country: string | null;
  /** ISO 3166-2 code of the province, for Thailand only. */
  region?: string | null;
  visitor_hash: string | null;
  /** Empty for views from before reading was measured. */
  device?: Device | null;
  read_percent?: number | null;
  read_seconds?: number | null;
}
interface ClickRow {
  view_id: number;
  target: Target;
}
interface PostRow {
  id: string;
  title: string;
  slug: string;
  tags: string[] | null;
  view_count: number | null;
}

export interface Tally {
  label: string;
  views: number;
  readers: number;
}
/** `code`: ISO country code, or the province number within Thailand. */
export interface PlaceTally extends Tally {
  code: string;
}
export interface GroupTally extends Tally {
  topPost: string;
  topPostPath: string;
  topChannel: string;
  bestTime: string;
  /** Where the true share could lie, given how few or many views there are (95%). */
  low: number;
  high: number;
}
export interface PostTally extends Tally {
  slug: string;
  path: string;
  /** Views since the post was published. */
  total: number;
  section: string;
  group: string;
  topChannel: string;
}
/** How a set of measured visits was read. */
export interface Reading {
  label: string;
  visits: number;
  /** Percent of the visits that reached the end. */
  finished: number;
  /** Middle value: half stayed longer, half shorter. */
  seconds: number;
}
export interface PostReading extends Reading {
  slug: string;
  /** Where most visits went next; empty when nobody pressed anything. */
  next: string;
}
export interface ReadingReport {
  visits: number;
  finished: number;
  seconds: number;
  /** Visits that got at least this far. */
  depth: { percent: number; visits: number }[];
  posts: PostReading[];
  /** Visits that went on to each place; one visit can go to several. */
  targets: { label: string; visits: number }[];
  /** Visits that went on to anywhere at all. */
  continued: number;
  devices: Reading[];
}
export interface AudienceReport {
  /** Null until supabase/add-reading-analytics.sql has been run. */
  reading: ReadingReport | null;
  /** Every view in the range. All other figures add up to this. */
  views: number;
  /** How many of them came from someone who opened HEAVY or more articles in one day. */
  heavy: number;
  readers: number;
  /** Readers who opened two or more articles on the same day. */
  multiReaders: number;
  groups: GroupTally[];
  posts: PostTally[];
  channels: Tally[];
  sources: Tally[];
  countries: PlaceTally[];
  provinces: PlaceTally[];
  daily: Tally[];
  /** Views per hour, day, week or month, with empty steps as 0. */
  series: SeriesPoint[];
  trend: {
    /** First day of each step; a step is a day, or a week in long ranges. */
    steps: string[];
    weekly: boolean;
    posts: { label: string; views: number[] }[];
    channels: { label: string; views: number[] }[];
  };
  /** views[channel][group], in the order of `channels` and `groups`. */
  matrix: number[][];
  /** Views in the equally long period just before this one; null when unknown. */
  previous: number | null;
  /** views[day][daypart] */
  heat: number[][];
  /** views[day][hour] */
  hours: number[][];
  detail: { date: string; time: string; title: string; section: string; group: string; channel: string; source: string; country: string; province: string; device: string; views: number }[];
  insights: string[];
  /** What to do next, each with the number it rests on. */
  actions: { title: string; why: string }[];
  /** The log was longer than MAX_ROWS, so only the newest rows were read. */
  truncated: boolean;
}

/** Opening this many articles in a day looks like checking the site or a bot. Those
 *  views are counted like any other; the report only says how many there are. */
export const HEAVY = 8;

const PAGE = 1000;
const MAX_ROWS = 50_000;

class Counter {
  private m = new Map<string, { views: number; readers: Set<string> }>();
  add(label: string, reader: string) {
    const e = this.m.get(label) ?? { views: 0, readers: new Set<string>() };
    e.views++;
    if (reader) e.readers.add(reader);
    this.m.set(label, e);
  }
  list(): Tally[] {
    return [...this.m]
      .map(([label, e]) => ({ label, views: e.views, readers: e.readers.size }))
      .sort((a, b) => b.views - a.views || a.label.localeCompare(b.label, "th"));
  }
}

export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

function busiest(heat: number[][]): string {
  let best = 0;
  let label = "";
  heat.forEach((row, d) =>
    row.forEach((v, p) => {
      if (v > best) {
        best = v;
        label = `วัน${DAYS[d]} ช่วง${DAYPARTS[p]}`;
      }
    })
  );
  return label;
}
const emptyHeat = () => DAYS.map(() => DAYPARTS.map(() => 0));

/** Wilson score interval, in whole percent. */
function likelyShare(k: number, n: number): { low: number; high: number } {
  if (!n) return { low: 0, high: 0 };
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { low: Math.max(0, Math.round((mid - half) * 100)), high: Math.min(100, Math.round((mid + half) * 100)) };
}

const DAY = 86_400_000;

export function buildAudience(
  rows: ViewRow[],
  posts: PostRow[],
  range: { fromISO: string; toISO: string; previous?: number | null; clicks?: ClickRow[] | null; bucket?: Bucket },
  truncated = false
): AudienceReport {
  const opened = new Map<string, number>();
  for (const v of rows) if (v.visitor_hash) opened.set(v.visitor_hash, (opened.get(v.visitor_hash) ?? 0) + 1);
  const heavy = [...opened.values()].filter((n) => n >= HEAVY).reduce((a, n) => a + n, 0);

  const start = Date.parse(bangkok(range.fromISO).date);
  const days = Math.round((Date.parse(bangkok(range.toISO).date) - start) / DAY) + 1;
  const stepDays = days > 45 ? 7 : 1;
  const steps = Array.from({ length: Math.ceil(days / stepDays) }, (_, i) =>
    new Date(start + i * stepDays * DAY).toISOString().slice(0, 10)
  );
  const line = () => steps.map(() => 0);
  const postTrend = new Map<string, number[]>();
  const channelTrend = new Map<string, number[]>();
  const cross = new Map<string, number>();
  const byId = new Map(posts.map((p) => [p.id, p]));
  const channels = new Counter();
  const sources = new Counter();
  const countries = new Counter();
  const provinces = new Counter();
  const daily = new Counter();
  const groupViews = new Counter();
  const postViews = new Counter();
  const perGroup = new Map<string, { posts: Counter; channels: Counter; heat: number[][] }>();
  const perPost = new Map<string, Counter>();
  const heat = emptyHeat();
  const hours = DAYS.map(() => HOURS.map(() => 0));
  const readers = new Map<string, Set<string>>();
  const detail = new Map<string, AudienceReport["detail"][number]>();

  for (const r of rows) {
    const post = byId.get(r.post_id);
    const at = bangkok(r.viewed_at);
    // The hash already changes every day, so one reader on two days counts twice.
    const reader = r.visitor_hash ?? "";
    const group = GROUPS[groupOf(post?.tags)];
    const channel = channelOf(r.referrer);
    const source = r.referrer || DIRECT;
    const country = countryName(r.country);

    channels.add(channel, reader);
    sources.add(source, reader);
    countries.add(r.country ?? "", reader);
    // Views without a province keep their own line, so the provinces add up to Thailand.
    if (r.country === "TH") provinces.add(THAI_PROVINCES[r.region ?? ""] ? r.region! : "", reader);
    daily.add(at.date, reader);
    groupViews.add(group, reader);
    postViews.add(r.post_id, reader);
    heat[at.day][at.part]++;
    hours[at.day][at.hour]++;
    cross.set(`${channel}|${group}`, (cross.get(`${channel}|${group}`) ?? 0) + 1);

    const step = Math.floor((Date.parse(at.date) - start) / DAY / stepDays);
    for (const [trend, key] of [[postTrend, r.post_id], [channelTrend, channel]] as const) {
      const t = trend.get(key) ?? line();
      if (step >= 0 && step < t.length) t[step]++;
      trend.set(key, t);
    }

    const g = perGroup.get(group) ?? { posts: new Counter(), channels: new Counter(), heat: emptyHeat() };
    g.posts.add(r.post_id, reader);
    g.channels.add(channel, reader);
    g.heat[at.day][at.part]++;
    perGroup.set(group, g);

    const pc = perPost.get(r.post_id) ?? new Counter();
    pc.add(channel, reader);
    perPost.set(r.post_id, pc);

    if (reader) readers.set(reader, (readers.get(reader) ?? new Set()).add(r.post_id));

    const visit = {
      date: at.date,
      time: HOURS[at.hour],
      title: post?.title ?? r.slug,
      section: post && sectionOf({ tags: post.tags ?? [] }) === "data" ? "Data & Marketing" : "AI",
      group,
      channel,
      source,
      country,
      // Readers in Thailand only; views from before provinces were recorded say so.
      province: r.country === "TH" ? THAI_PROVINCES[r.region ?? ""] ?? "ไม่ทราบ" : "",
      device: r.device ? DEVICES[r.device] : "ไม่ทราบ",
    };
    const key = JSON.stringify(visit);
    const seen = detail.get(key);
    if (seen) seen.views++;
    else detail.set(key, { ...visit, views: 1 });
  }

  const titleOf = (id: string) => byId.get(id)?.title ?? "บทความที่ลบแล้ว";
  const pathOf = (id: string) => {
    const p = byId.get(id);
    return p ? postPath(p) : "";
  };

  const groups: GroupTally[] = groupViews.list().map((t) => {
    const g = perGroup.get(t.label)!;
    const top = g.posts.list()[0].label;
    return {
      ...t,
      topPost: titleOf(top),
      topPostPath: pathOf(top),
      topChannel: g.channels.list()[0].label,
      bestTime: busiest(g.heat),
      ...likelyShare(t.views, rows.length),
    };
  });
  const channelList = channels.list();

  const report: AudienceReport = {
    reading: range.clicks ? readingOf(rows, range.clicks, byId) : null,
    views: rows.length,
    heavy,
    series: seriesOf(rows, range.fromISO, range.toISO, range.bucket ?? "day"),
    readers: readers.size,
    multiReaders: [...readers.values()].filter((s) => s.size > 1).length,
    groups,
    posts: postViews.list().map((t) => {
      const p = byId.get(t.label);
      return {
        ...t,
        label: titleOf(t.label),
        slug: p?.slug ?? "",
        path: pathOf(t.label),
        total: Math.max(p?.view_count ?? 0, t.views),
        section: p && sectionOf({ tags: p.tags ?? [] }) === "data" ? "Data & Marketing" : "AI",
        group: GROUPS[groupOf(p?.tags)],
        topChannel: perPost.get(t.label)!.list()[0].label,
      };
    }),
    channels: channelList,
    sources: sources.list(),
    countries: countries.list().map((t) => ({ ...t, code: t.label, label: countryName(t.label) })),
    provinces: provinces.list().map((t) => ({ ...t, code: t.label, label: THAI_PROVINCES[t.label] ?? "ไม่ทราบจังหวัด" })),
    daily: daily.list().sort((a, b) => a.label.localeCompare(b.label)),
    trend: {
      steps,
      weekly: stepDays === 7,
      posts: postViews.list().slice(0, 6).map((t) => ({ label: titleOf(t.label), views: postTrend.get(t.label)! })),
      channels: channelList.slice(0, 6).map((t) => ({ label: t.label, views: channelTrend.get(t.label)! })),
    },
    matrix: channelList.map((c) => groups.map((g) => cross.get(`${c.label}|${g.label}`) ?? 0)),
    previous: range.previous ?? null,
    heat,
    hours,
    detail: [...detail.values()].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.views - a.views),
    insights: [],
    actions: [],
    truncated,
  };
  report.insights = insightsOf(report);
  report.actions = actionsOf(report);
  return report;
}

/** Steps in Thai time, so a bar for 26 December holds that day in Thailand. */
function seriesOf(rows: ViewRow[], fromISO: string, toISO: string, bucket: Bucket): SeriesPoint[] {
  const shift = 7 * 3_600_000;
  const floor = (ms: number) => {
    const d = new Date(ms + shift);
    if (bucket === "hour") d.setUTCMinutes(0, 0, 0);
    else d.setUTCHours(0, 0, 0, 0);
    if (bucket === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    if (bucket === "month") d.setUTCDate(1);
    return d;
  };
  const counts = new Map<string, number>();
  const iso = (d: Date) => new Date(d.getTime() - shift).toISOString();
  const last = floor(Date.parse(toISO));
  for (const d = floor(Date.parse(fromISO)); d <= last; ) {
    counts.set(iso(d), 0);
    if (bucket === "hour") d.setUTCHours(d.getUTCHours() + 1);
    else if (bucket === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCDate(d.getUTCDate() + (bucket === "week" ? 7 : 1));
  }
  for (const r of rows) {
    const at = iso(floor(Date.parse(r.viewed_at)));
    counts.set(at, (counts.get(at) ?? 0) + 1);
  }
  return [...counts].map(([bucket_start, views]) => ({ bucket_start, views }));
}

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

function readingOf(rows: ViewRow[], clicks: ClickRow[], byId: Map<string, PostRow>): ReadingReport {
  // A device is stored with every view since measuring began. A visit that never
  // reported back was closed at once, so it counts as not read.
  const visits = rows.filter((r) => r.device);
  const ids = new Set(visits.map((r) => r.id));
  const wentTo = new Map<number, Target[]>();
  for (const c of clicks)
    if (ids.has(c.view_id) && c.target in TARGETS) wentTo.set(c.view_id, [...(wentTo.get(c.view_id) ?? []), c.target]);

  const sum = (label: string, set: ViewRow[]): Reading => ({
    label,
    visits: set.length,
    finished: percent(set.filter((r) => (r.read_percent ?? 0) >= FINISHED).length, set.length),
    seconds: middle(set.map((r) => r.read_seconds ?? 0)),
  });
  const targets = (set: ViewRow[]) => {
    const n = new Map<Target, number>();
    for (const r of set) for (const t of wentTo.get(r.id) ?? []) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n].map(([t, v]) => ({ label: TARGETS[t] as string, visits: v })).sort((a, b) => b.visits - a.visits);
  };
  const split = <K,>(key: (r: ViewRow) => K) => {
    const m = new Map<K, ViewRow[]>();
    for (const r of visits) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
    return [...m].sort((a, b) => b[1].length - a[1].length);
  };
  const all = sum("", visits);
  return {
    visits: all.visits,
    finished: all.finished,
    seconds: all.seconds,
    depth: [25, 50, 75, FINISHED].map((p) => ({ percent: p, visits: visits.filter((r) => (r.read_percent ?? 0) >= p).length })),
    posts: split((r) => r.post_id).map(([id, set]) => ({
      ...sum(byId.get(id)?.title ?? "บทความที่ลบแล้ว", set),
      slug: byId.get(id)?.slug ?? "",
      next: targets(set)[0]?.label ?? "",
    })),
    targets: targets(visits),
    continued: wentTo.size,
    devices: split((r) => r.device!).map(([d, set]) => sum(DEVICES[d], set)),
  };
}

/** 95 → "1 นาที 35 วินาที" */
export const duration = (s: number) =>
  s < 60 ? `${s} วินาที` : `${Math.floor(s / 60)} นาที${s % 60 ? ` ${s % 60} วินาที` : ""}`;

/** Fewer measured visits than this say too little to conclude anything. */
const ENOUGH_VISITS = 30;

/** The findings in plain Thai, with how far to trust them. */
function insightsOf(r: AudienceReport): string[] {
  if (!r.views) return [];
  const out: string[] = [];
  const [first, second] = r.groups;
  if (r.previous !== null && r.previous >= 20) {
    const change = Math.round(((r.views - r.previous) / r.previous) * 100);
    out.push(
      change === 0
        ? "ยอดอ่านเท่ากับช่วงก่อนหน้าที่ยาวเท่ากัน"
        : `ยอดอ่าน${change > 0 ? "เพิ่มขึ้น" : "ลดลง"} ${Math.abs(change)}% จากช่วงก่อนหน้าที่ยาวเท่ากัน (${r.previous.toLocaleString()} ครั้ง)`
    );
  }
  out.push(
    `กลุ่มที่อ่านมากที่สุดคือ${first.label} ${percent(first.views, r.views)}% ของยอดอ่าน` +
      (second ? ` รองลงมาคือ${second.label} ${percent(second.views, r.views)}%` : "") +
      (second && second.high >= first.low ? " สองกลุ่มนี้ยังใกล้กันเกินกว่าจะบอกว่ากลุ่มไหนนำจริง" : "")
  );
  const known = r.channels.filter((c) => c.label !== DIRECT);
  const direct = r.channels.find((c) => c.label === DIRECT);
  if (known[0])
    out.push(
      `ช่องทางที่ระบุได้และพาคนมามากที่สุดคือ ${known[0].label} ${known[0].views.toLocaleString()} ครั้ง` +
        (direct ? ` ส่วนอีก ${percent(direct.views, r.views)}% ไม่ทราบที่มา` : "")
    );
  out.push(`คนอ่านมากที่สุดใน${busiest(r.heat)}`);
  if (r.readers)
    out.push(`ผู้อ่าน ${percent(r.multiReaders, r.readers)}% เปิดอ่านมากกว่า 1 บทความในวันเดียวกัน`);
  if (r.reading && r.reading.visits >= ENOUGH_VISITS) {
    const { finished, seconds, devices, targets, continued, visits } = r.reading;
    out.push(`อ่านจนจบ ${finished}% ของการเปิดที่วัดได้ เวลาอ่านค่ากลาง ${duration(seconds)}`);
    out.push(`${percent(devices[0].visits, visits)}% อ่านจาก${devices[0].label}`);
    out.push(
      targets[0]
        ? `${percent(continued, visits)}% กดไปต่อหลังอ่าน มากที่สุดคือ${targets[0].label}`
        : "ยังไม่มีใครกดไปต่อหลังอ่าน"
    );
  }
  if (r.posts.length > 5)
    out.push(
      `3 บทความแรกรวมกันได้ ${percent(r.posts.slice(0, 3).reduce((a, p) => a + p.views, 0), r.views)}% ของยอดอ่าน จากทั้งหมด ${r.posts.length} บทความที่มีคนเปิด`
    );
  if (percent(r.heavy, r.views) >= 10)
    out.push(
      `${percent(r.heavy, r.views)}% ของยอดอ่านมาจากคนที่เปิด ${HEAVY} บทความขึ้นไปในวันเดียว อาจเป็นการตรวจเว็บหรือบอต สัดส่วนต่าง ๆ จึงอาจเอียงได้`
    );
  if (r.views < FEW)
    out.push(`ช่วงนี้มียอดอ่าน ${r.views.toLocaleString()} ครั้ง ยังน้อยเกินจะสรุปแน่ชัด ใช้ดูแนวโน้มก่อน`);
  return out;
}

/** Below this many views, shares move a lot from one reader to the next. */
const FEW = 300;

function actionsOf(r: AudienceReport): AudienceReport["actions"] {
  if (!r.views) return [];
  const out: AudienceReport["actions"] = [];
  const top = r.groups[0];
  out.push({
    title: `เขียนเรื่องสำหรับ${top.label}ต่ออีก 1-2 บทความ`,
    why: `กลุ่มนี้คือ ${percent(top.views, r.views)}% ของยอดอ่าน เรื่องที่คนเปิดมากที่สุดคือ "${top.topPost}"`,
  });
  const direct = r.channels.find((c) => c.label === DIRECT);
  if (direct && percent(direct.views, r.views) >= 40)
    out.push({
      title: "ใช้ลิงก์จากแท็บ \"สร้างลิงก์แชร์\" ทุกครั้งที่โพสต์",
      why: `ตอนนี้ ${percent(direct.views, r.views)}% ไม่ทราบที่มา ลิงก์แบบนี้บอกได้ว่าคนมาจากช่องทางไหน`,
    });
  out.push({ title: `ลองลงบทความใหม่ก่อน${busiest(r.heat)}`, why: "เป็นช่วงที่มีคนอ่านมากที่สุดในรอบนี้" });
  if (r.reading && r.reading.visits >= ENOUGH_VISITS) {
    const { finished, devices, targets, visits, posts } = r.reading;
    if (finished < 40)
      out.push({ title: "ย้ายคำตอบสำคัญขึ้นต้นเรื่อง และตัดส่วนที่ยาวเกิน", why: `มีแค่ ${finished}% ที่อ่านจนจบ` });
    if (devices[0].label === DEVICES.mobile && percent(devices[0].visits, visits) >= 60)
      out.push({
        title: "เขียนย่อหน้าสั้น และเลี่ยงตารางเกิน 3 คอลัมน์",
        why: `${percent(devices[0].visits, visits)}% อ่านจากมือถือ`,
      });
    if (!targets.some((t) => t.label === TARGETS.hire))
      out.push({ title: "ใส่ลิงก์หน้ารับงานท้ายบทความที่คนเปิดมากที่สุด", why: `ยังไม่มีใครกดไปหน้ารับงาน เริ่มที่ "${posts[0].label}"` });
  }
  if (r.readers >= 20 && percent(r.multiReaders, r.readers) < 25)
    out.push({
      title: "ใส่ลิงก์อ่านต่อกลางบทความที่คนเข้ามากที่สุด",
      why: `มีผู้อ่านแค่ ${percent(r.multiReaders, r.readers)}% ที่เปิดอ่านเรื่องที่สอง เริ่มที่ "${r.posts[0].label}"`,
    });
  return out;
}

/** Each step needs one more file run in Supabase; an older database is read without the newest columns. */
const BASE = "id, viewed_at, post_id, slug, referrer, country, visitor_hash";
const COLUMNS = [
  `${BASE}, region, device, read_percent, read_seconds`, // supabase/add-reading-analytics.sql
  `${BASE}, region`, // supabase/add-view-region.sql
  BASE,
];

/** Clicks since `fromISO`; null when the table does not exist yet. */
async function loadClicks(admin: ReturnType<typeof createAdminClient>, fromISO: string): Promise<ClickRow[] | null> {
  const rows: ClickRow[] = [];
  for (let at = 0; at < MAX_ROWS; at += PAGE) {
    const { data, error } = await admin
      .from("blog_clicks")
      .select("view_id, target")
      .gte("clicked_at", fromISO)
      .order("id")
      .range(at, at + PAGE - 1);
    if (error) return null;
    rows.push(...(data as ClickRow[]));
    if (data.length < PAGE) break;
  }
  return rows;
}

export async function loadAudience(
  admin: ReturnType<typeof createAdminClient>,
  { fromISO, toISO, bucket }: { fromISO: string; toISO: string; bucket?: Bucket },
  /** Only this article's views. */
  postId?: string
): Promise<AudienceReport | null> {
  const rows: ViewRow[] = [];
  let truncated = false;
  let version = 0;
  const clicksP = loadClicks(admin, fromISO);
  const postsP = admin.from("blog_posts").select("id, title, slug, tags, view_count");
  const span = Date.parse(toISO) - Date.parse(fromISO);
  let earlier = admin
    .from("blog_views")
    .select("id", { count: "exact", head: true })
    .gte("viewed_at", new Date(Date.parse(fromISO) - span).toISOString())
    .lt("viewed_at", fromISO);
  if (postId) earlier = earlier.eq("post_id", postId);
  const previousP = Promise.resolve(earlier);
  for (let at = 0; ; at += PAGE) {
    if (at >= MAX_ROWS) {
      truncated = true;
      break;
    }
    let page = admin.from("blog_views").select(COLUMNS[version]).gte("viewed_at", fromISO).lte("viewed_at", toISO);
    if (postId) page = page.eq("post_id", postId);
    const { data, error } = await page.order("id", { ascending: false }).range(at, at + PAGE - 1);
    if (error?.code === "42703" && version < COLUMNS.length - 1) {
      version++; // a column is missing: try the next, shorter list
      at -= PAGE;
      continue;
    }
    if (error) {
      console.error("[audience] views failed", error.message);
      return null;
    }
    rows.push(...((data as unknown as ViewRow[]) ?? []));
    if (!data || data.length < PAGE) break;
  }
  const { data: posts, error } = await postsP;
  if (error) {
    console.error("[audience] posts failed", error.message);
    return null;
  }
  const { count: before, error: beforeError } = await previousP;
  const previous = beforeError ? null : (before ?? 0);
  return buildAudience(rows, (posts as PostRow[]) ?? [], { fromISO, toISO, bucket, previous, clicks: version ? null : await clicksP }, truncated);
}

/** The first `size` rows and one line for the rest, so a short list still adds up to every view. */
export function shortList(rows: Tally[], size = 8): { label: string; views: number }[] {
  if (rows.length <= size) return rows;
  const rest = rows.slice(size - 1);
  return [...rows.slice(0, size - 1), { label: `อื่น ๆ ${rest.length} รายการ`, views: rest.reduce((a, r) => a + r.views, 0) }];
}
