"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import ShareLink from "@/components/admin/ShareLink";
import { DAYPARTS, DAYS, DIRECT, duration, HEAVY, percent, type AudienceReport, type Reading } from "@/lib/audience";
import { FINISHED } from "@/lib/reading";
import { nearMisses, type SearchReport } from "@/lib/search-insight";

// three.js is large: load it only when this page is open.
const CountryGlobe = dynamic(() => import("@/components/admin/CountryGlobe"), {
  ssr: false,
  loading: () => <p className="flex h-[30rem] items-center justify-center text-sm text-muted">กำลังโหลดลูกโลก</p>,
});

const nf = (n: number) => n.toLocaleString("en-US");

/**
 * Who reads the blog, in four steps: the data behind it, the charts, what they
 * say, and what to do next. Every chart uses one hue and prints its numbers, so
 * nothing depends on telling colours apart or on hovering.
 */
export default function AudienceExplorer({
  report: r,
  search,
  articles,
  site,
  query,
}: {
  report: AudienceReport;
  search: SearchReport;
  articles: { title: string; path: string }[];
  site: string;
  query: string;
}) {
  if (!r.views)
    return (
      <p className="glass mt-8 p-6 text-sm text-muted">
        ช่วงนี้ยังไม่มีข้อมูลผู้อ่านให้วิเคราะห์ ลองเลือกช่วงเวลาที่ยาวขึ้น
      </p>
    );

  const direct = r.channels.find((c) => c.label === DIRECT)?.views ?? 0;
  const unknownCountry = r.countries.find((c) => c.label === "ไม่ทราบ")?.views ?? 0;

  return (
    <div className="mt-10 space-y-10">
      <Step n={1} title="ข้อมูลที่มี" note="นับเฉพาะคนที่เปิดบทความ คนเดิมเปิดเรื่องเดิมซ้ำใน 30 นาทีนับครั้งเดียว">
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Fact label="ยอดอ่าน" value={nf(r.views)} hint={`${r.posts.length} บทความมีคนเปิด`} />
          <Fact label="ผู้อ่าน" value={nf(r.readers)} hint="นับไม่ซ้ำภายในวันเดียวกัน" />
          <Fact label="รู้ว่ามาจากไหน" value={`${percent(r.views - direct, r.views)}%`} hint="ที่เหลือเข้าตรงหรือแอปไม่บอกที่มา" />
          <Fact label="รู้ประเทศ" value={`${percent(r.views - unknownCountry, r.views)}%`} hint={`มากที่สุด ${r.countries[0].label}`} />
        </dl>
        {r.heavy > 0 && (
          <p className="mt-3 text-xs leading-relaxed text-muted">
            ในนี้มี {nf(r.heavy)} ครั้งจากคนที่เปิด {HEAVY} บทความขึ้นไปในวันเดียว อาจเป็นการตรวจเว็บหรือบอต
            นับรวมอยู่ในทุกตัวเลขของทุกหน้า
          </p>
        )}
        {r.truncated && <p className="mt-3 text-xs text-muted">ช่วงนี้ข้อมูลยาวมาก แสดงเฉพาะ 50,000 ครั้งล่าสุด</p>}
      </Step>

      <Step n={2} title="ดูข้อมูลจากหลายมุม">
        <div className="space-y-6">
          <PostPanel r={r} query={query} />
          <ReadingPanel r={r} query={query} />
          <SearchPanel search={search} site={site} />
          <ChannelPanel r={r} share={<ShareLink articles={articles} site={site} />} />
          <CountryPanel r={r} />
        </div>
      </Step>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-6">
        <Step n={3} title="ข้อมูลบอกอะไร">
          <ul className="glass divide-y divide-line/[0.06]">
            {r.insights.map((t) => (
              <li key={t} className="p-4 text-sm leading-relaxed">{t}</li>
            ))}
          </ul>
        </Step>
        <Step n={4} title="ควรทำอะไรต่อ">
          <ol className="glass divide-y divide-line/[0.06]">
            {r.actions.map((a) => (
              <li key={a.title} className="p-4">
                <p className="text-sm font-semibold leading-relaxed">{a.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{a.why}</p>
              </li>
            ))}
          </ol>
        </Step>
      </div>
    </div>
  );
}

// ─── Top posts ───────────────────────────────────────────────────────────────
function PostPanel({ r, query }: { r: AudienceReport; query: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? r.posts : r.posts.slice(0, 10);
  const max = r.posts[0].views;

  return (
    <Panel
      id="posts"
      title="Top posts"
      views={[
        {
          label: "อันดับ",
          note: "กดชื่อบทความเพื่อดูสถิติของเรื่องนั้น",
          body: (
            <>
              <ol>
                {shown.map((p, i) => (
                  <Bar
                    key={p.slug || i}
                    share={p.views / max}
                    value={nf(p.views)}
                    label={
                      p.slug ? (
                        <Link href={`/admin/analytics/${encodeURIComponent(p.slug)}?${query}`} className="hover:text-cyan">
                          {i + 1}. {p.label}
                        </Link>
                      ) : (
                        `${i + 1}. ${p.label}`
                      )
                    }
                    detail={`${p.group} · ผู้อ่าน ${nf(p.readers)} · มาจาก ${p.topChannel} · ตั้งแต่ลงมา ${nf(p.total)} ครั้ง`}
                  />
                ))}
              </ol>
              {r.posts.length > 10 && (
                <button
                  type="button"
                  onClick={() => setAll(!all)}
                  className="mt-3 rounded-lg border border-line/10 px-3 py-1.5 text-xs text-muted transition-colors hover:border-cyan/40 hover:text-cyan"
                >
                  {all ? "แสดง 10 อันดับแรก" : `แสดงทั้งหมด ${r.posts.length} บทความ`}
                </button>
              )}
            </>
          ),
        },
        {
          label: "กลุ่มผู้อ่าน",
          note: "ประเมินจากหัวข้อที่เปิดอ่าน เว็บไม่ได้เก็บอายุ เพศ หรืออาชีพ แถบจางคือช่วงที่สัดส่วนจริงน่าจะอยู่ ยิ่งข้อมูลน้อยแถบยิ่งกว้าง",
          body: (
            <ol>
              {r.groups.map((g) => (
                <Bar
                  key={g.label}
                  share={g.views / r.views}
                  range={[g.low, g.high]}
                  value={`${percent(g.views, r.views)}%`}
                  label={g.label}
                  detail={`${nf(g.views)} ครั้ง (น่าจะอยู่ระหว่าง ${g.low}-${g.high}%) · อ่านมากสุด${g.bestTime} · เรื่องเด่น ${g.topPost}`}
                />
              ))}
            </ol>
          ),
        },
        {
          label: "แนวโน้ม",
          note: `ยอดอ่าน${r.trend.weekly ? "รายสัปดาห์" : "รายวัน"}ของ 6 เรื่องแรก ทุกกราฟใช้สเกลเดียวกัน`,
          body: <Trends steps={r.trend.steps} weekly={r.trend.weekly} lines={r.trend.posts} />,
        },
        {
          label: "วันและเวลา",
          note: "ยอดอ่านแยกตามวันและช่วงเวลาในไทย สีเข้มคือคนอ่านมาก",
          body: <Grid corner="วัน" columns={DAYPARTS} rows={DAYS.map((label, i) => ({ label, cells: r.heat[i] }))} />,
        },
      ]}
    />
  );
}

// ─── Reading ─────────────────────────────────────────────────────────────────
const readingLine = (x: Reading) => `วัดได้ ${nf(x.visits)} ครั้ง · เวลาอ่านค่ากลาง ${duration(x.seconds)}`;

function ReadingPanel({ r, query }: { r: AudienceReport; query: string }) {
  const [all, setAll] = useState(false);
  const d = r.reading;
  if (!d?.visits)
    return (
      <Notice id="reading" title="การอ่าน">
        {d
          ? "ช่วงนี้ยังไม่มีข้อมูล เว็บเพิ่งเริ่มวัด จะเห็นตัวเลขเมื่อมีคนเปิดอ่านบทความ"
          : "ยังไม่เริ่มวัด ให้รันไฟล์ supabase/add-reading-analytics.sql ใน Supabase › SQL Editor แล้วรีเฟรชหน้านี้"}
      </Notice>
    );
  const few = d.visits < 30 ? ` ตอนนี้วัดได้ ${nf(d.visits)} ครั้ง ยังน้อย ใช้ดูแนวโน้มก่อน` : "";
  return (
    <Panel
      id="reading"
      title="การอ่าน"
      views={[
        {
          label: "อ่านจบไหม",
          note: `ในการเปิดอ่าน 100 ครั้ง มีกี่ครั้งที่เลื่อนไปถึงแต่ละจุดของเนื้อหา เวลาอ่านค่ากลาง ${duration(d.seconds)}${few}`,
          body: (
            <ol>
              {d.depth.map((p) => (
                <Bar
                  key={p.percent}
                  share={p.visits / d.visits}
                  value={`${percent(p.visits, d.visits)}%`}
                  label={p.percent === FINISHED ? "อ่านจนจบ" : `ถึง ${p.percent}% ของเนื้อหา`}
                  detail={`${nf(p.visits)} จาก ${nf(d.visits)} ครั้ง`}
                />
              ))}
            </ol>
          ),
        },
        {
          label: "รายบทความ",
          note: "แถบคือสัดส่วนที่อ่านจนจบ เรียงตามจำนวนครั้งที่เปิด",
          body: (
            <>
              <ol>
                {(all ? d.posts : d.posts.slice(0, 10)).map((p, i) => (
                  <Bar
                    key={p.slug || i}
                    share={p.finished / 100}
                    value={`จบ ${p.finished}%`}
                    label={
                      p.slug ? (
                        <Link href={`/admin/analytics/${encodeURIComponent(p.slug)}?${query}`} className="hover:text-cyan">
                          {p.label}
                        </Link>
                      ) : (
                        p.label
                      )
                    }
                    detail={`${readingLine(p)}${p.next ? ` · กดต่อมากสุด ${p.next}` : ""}`}
                  />
                ))}
              </ol>
              {d.posts.length > 10 && (
                <button
                  type="button"
                  onClick={() => setAll(!all)}
                  className="mt-3 rounded-lg border border-line/10 px-3 py-1.5 text-xs text-muted transition-colors hover:border-cyan/40 hover:text-cyan"
                >
                  {all ? "แสดง 10 เรื่องแรก" : `แสดงทั้งหมด ${d.posts.length} บทความ`}
                </button>
              )}
            </>
          ),
        },
        {
          label: "อ่านแล้วไปไหนต่อ",
          note: `${percent(d.continued, d.visits)}% ของการเปิดอ่านมีการกดไปต่อ หนึ่งครั้งกดได้หลายที่ ตัวเลขรวมกันจึงเกิน 100% ได้`,
          body: d.targets.length ? (
            <ol>
              {d.targets.map((t) => (
                <Bar
                  key={t.label}
                  share={t.visits / d.visits}
                  value={`${percent(t.visits, d.visits)}%`}
                  label={t.label}
                  detail={`${nf(t.visits)} ครั้ง`}
                />
              ))}
            </ol>
          ) : (
            <p className="py-6 text-sm text-muted">ยังไม่มีใครกดไปต่อในช่วงนี้</p>
          ),
        },
        {
          label: "มือถือหรือคอม",
          note: "iPad บางรุ่นแจ้งตัวเองว่าเป็นคอมพิวเตอร์ ตัวเลขแท็บเล็ตจึงอาจต่ำกว่าจริง",
          body: (
            <ol>
              {d.devices.map((x) => (
                <Bar
                  key={x.label}
                  share={x.visits / d.visits}
                  value={`${percent(x.visits, d.visits)}%`}
                  label={x.label}
                  detail={`${readingLine(x)} · อ่านจนจบ ${x.finished}%`}
                />
              ))}
            </ol>
          ),
        },
      ]}
    />
  );
}

// ─── Google searches ─────────────────────────────────────────────────────────
const SEARCH_PROBLEM = {
  key: "ลงชื่อเข้าใช้ Google ไม่สำเร็จ ตรวจว่า GSC_SERVICE_ACCOUNT ใน Vercel มีเนื้อหาไฟล์ JSON ครบทั้งไฟล์",
  access: "Google ยังไม่ให้สิทธิ์ดูเว็บนี้ เพิ่มอีเมลของ Service Account เป็นผู้ใช้ใน Search Console แล้วลองใหม่",
  google: "Google ไม่ตอบกลับ ลองโหลดหน้านี้ใหม่อีกครั้ง",
};

function SearchPanel({ search: s, site }: { search: SearchReport; site: string }) {
  if (s.status !== "ok")
    return (
      <Notice id="search" title="คำค้นจาก Google">
        {s.status === "error" ? (
          SEARCH_PROBLEM[s.reason]
        ) : (
          <>
            ยังไม่ได้เชื่อม Google Search Console ระหว่างนี้เปิดดูคำค้นได้ที่{" "}
            <a
              href={`https://search.google.com/search-console/performance/search-analytics?resource_id=${encodeURIComponent(`${site}/`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan underline"
            >
              Search Console
            </a>
          </>
        )}
      </Notice>
    );
  const near = nearMisses(s.queries);
  const line = (x: { clicks: number; impressions: number; position: number }) =>
    `แสดง ${nf(x.impressions)} ครั้ง · กดเข้า ${percent(x.clicks, x.impressions)}% · อันดับเฉลี่ย ${x.position}`;
  const list = (rows: typeof s.queries) =>
    rows.length ? (
      <ol>
        {rows.slice(0, 20).map((q) => (
          <Bar
            key={q.label}
            share={q.impressions / Math.max(...rows.map((x) => x.impressions))}
            value={`${nf(q.clicks)} คลิก`}
            label={q.label}
            detail={line(q)}
          />
        ))}
      </ol>
    ) : (
      <p className="py-6 text-sm text-muted">ช่วงนี้ Google ยังไม่มีข้อมูลให้แสดง</p>
    );
  const pageName = (url: string) => {
    try {
      return decodeURIComponent(url.replace(site, "")) || "/";
    } catch {
      return url;
    }
  };
  return (
    <Panel
      id="search"
      title="คำค้นจาก Google"
      views={[
        {
          label: "คำค้น",
          note: `รวม ${nf(s.clicks)} คลิก จากการแสดงผล ${nf(s.impressions)} ครั้ง ข้อมูลของ Google ช้ากว่าจริง 2-3 วัน และไม่บอกคำที่มีคนค้นน้อยมาก แถบคือจำนวนครั้งที่แสดง`,
          body: list(s.queries),
        },
        {
          label: "โอกาสขยับอันดับ",
          note: "คำที่ Google แสดงเว็บเราบ่อย แต่ยังไม่อยู่ 3 อันดับแรก ลองปรับชื่อเรื่องหรือตอบคำถามให้ครบขึ้น",
          body: list(near),
        },
        { label: "หน้าที่คนเจอ", body: list(s.pages.map((p) => ({ ...p, label: pageName(p.label) }))) },
      ]}
    />
  );
}

// ─── Top referrers ───────────────────────────────────────────────────────────
function ChannelPanel({ r, share }: { r: AudienceReport; share: ReactNode }) {
  return (
    <Panel
      id="referrers"
      title="Top referrers"
      views={[
        {
          label: "ช่องทาง",
          note: "รวมเว็บที่เป็นช่องทางเดียวกันไว้ด้วยกัน เช่น m.facebook.com กับ l.facebook.com",
          body: (
            <ol>
              {r.channels.map((c) => (
                <Bar
                  key={c.label}
                  share={c.views / r.views}
                  value={`${percent(c.views, r.views)}%`}
                  label={c.label}
                  detail={`${nf(c.views)} ครั้ง · ผู้อ่าน ${nf(c.readers)}`}
                />
              ))}
            </ol>
          ),
        },
        {
          label: "ช่องทางไหนอ่านเรื่องอะไร",
          note: "ยอดอ่านของแต่ละช่องทาง แยกตามกลุ่มผู้อ่าน",
          body: (
            <Grid
              corner="ช่องทาง"
              columns={r.groups.map((g) => g.label)}
              rows={r.channels.map((c, i) => ({ label: c.label, cells: r.matrix[i] }))}
            />
          ),
        },
        {
          label: "แนวโน้ม",
          note: `ยอดอ่าน${r.trend.weekly ? "รายสัปดาห์" : "รายวัน"}ของแต่ละช่องทาง ทุกกราฟใช้สเกลเดียวกัน`,
          body: <Trends steps={r.trend.steps} weekly={r.trend.weekly} lines={r.trend.channels} />,
        },
        {
          label: "สร้างลิงก์แชร์",
          note: "เลือกบทความแล้วคัดลอกลิงก์ของช่องทางที่จะโพสต์ รายงานจะบอกได้ว่าคนมาจากช่องทางนั้น",
          body: share,
        },
        {
          label: "เว็บที่มา",
          note: "ชื่อเว็บตามที่เบราว์เซอร์ส่งมา",
          body: (
            <ol>
              {r.sources.slice(0, 20).map((s) => (
                <Bar key={s.label} share={s.views / r.sources[0].views} value={nf(s.views)} label={s.label} />
              ))}
            </ol>
          ),
        },
      ]}
    />
  );
}

// ─── Top countries ───────────────────────────────────────────────────────────
function CountryPanel({ r }: { r: AudienceReport }) {
  const thailand = r.provinces.reduce((a, p) => a + p.views, 0);
  const located = r.provinces.some((p) => p.code);
  return (
    <Panel
      id="countries"
      title="Top countries"
      views={[
        {
          label: "ลูกโลก",
          note: "แต่ละประเทศและแต่ละจังหวัดของไทยมีสีของตัวเอง แท่งคือยอดอ่าน ลากเพื่อหมุน ชี้เพื่อดูชื่อ",
          body: <CountryGlobe countries={r.countries} provinces={r.provinces} />,
        },
        {
          label: "อันดับประเทศ",
          body: (
            <ol>
              {r.countries.map((c) => (
                <Bar
                  key={c.code}
                  share={c.views / r.views}
                  value={`${percent(c.views, r.views)}%`}
                  label={c.label}
                  detail={`${nf(c.views)} ครั้ง · ผู้อ่าน ${nf(c.readers)}`}
                />
              ))}
            </ol>
          ),
        },
        {
          label: "อันดับจังหวัด",
          note: `ทุกบรรทัดรวมกันเท่ากับยอดของไทย ${nf(thailand)} ครั้ง เว็บเริ่มเก็บจังหวัดเมื่อ 30 ธ.ค. 2569 ยอดก่อนหน้านั้นอยู่ใน "ไม่ทราบจังหวัด" จังหวัดประเมินจากเครือข่ายอินเทอร์เน็ต เน็ตมือถือมักแสดงเป็นกรุงเทพฯ`,
          body: located ? (
            <ol>
              {r.provinces.map((p) => (
                <Bar
                  key={p.code}
                  share={p.views / thailand}
                  value={`${percent(p.views, thailand)}%`}
                  label={p.label}
                  detail={`${nf(p.views)} ครั้ง · ผู้อ่าน ${nf(p.readers)}`}
                />
              ))}
            </ol>
          ) : (
            <p className="py-6 text-sm leading-relaxed text-muted">
              ช่วงนี้ยังไม่มียอดอ่านที่ทราบจังหวัด
            </p>
          ),
        },
      ]}
    />
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────────
function Step({ n, title, note, children }: { n: number; title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-lg font-bold">
        <span className="mr-2 text-cyan">{n}</span>
        {title}
      </h2>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Notice({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div id={id} className="glass scroll-mt-6 p-5 md:p-6">
      <h3 className="font-display text-base font-bold">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="glass p-5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</dd>
      <dd className="mt-1 text-xs text-muted">{hint}</dd>
    </div>
  );
}

function Panel({ id, title, views }: { id: string; title: string; views: { label: string; note?: string; body: ReactNode }[] }) {
  const [at, setAt] = useState(0);
  const view = views[at];
  return (
    <div id={id} className="glass scroll-mt-6 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold">{title}</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label={`มุมมองของ ${title}`}>
          {views.map((v, i) => (
            <button
              key={v.label}
              type="button"
              aria-pressed={i === at}
              onClick={() => setAt(i)}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                i === at ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line/10 text-muted hover:border-cyan/40 hover:text-cyan"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
      {view.note && <p className="mt-3 text-xs leading-relaxed text-muted">{view.note}</p>}
      <div className="mt-4">{view.body}</div>
    </div>
  );
}

function Bar({
  label,
  detail,
  value,
  share,
  range,
}: {
  label: ReactNode;
  detail?: string;
  value: string;
  share: number; // 0..1 of the track
  range?: [number, number]; // percent of the track
}) {
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="min-w-0 leading-snug">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{value}</span>
      </div>
      <div className="relative mt-1.5 h-2 rounded-r bg-line/[0.06]" aria-hidden>
        {range && (
          <div className="absolute inset-y-0 bg-cyan/25" style={{ left: `${range[0]}%`, width: `${range[1] - range[0]}%` }} />
        )}
        <div className="absolute inset-y-0 left-0 rounded-r bg-cyan/80" style={{ width: `max(2px, ${share * 100}%)` }} />
      </div>
      {detail && <p className="mt-1.5 text-xs leading-relaxed text-muted">{detail}</p>}
    </li>
  );
}

/** Numbers in a table, shaded by size. */
function Grid({ corner, columns, rows }: { corner: string; columns: string[]; rows: { label: string; cells: number[] }[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.cells));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] border-separate border-spacing-0.5 text-xs">
        <thead>
          <tr>
            <th scope="col" className="p-2 text-left font-normal text-muted">{corner}</th>
            {columns.map((c) => (
              <th key={c} scope="col" className="p-2 text-center align-bottom font-normal leading-snug text-muted">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="p-2 text-left font-normal leading-snug">{r.label}</th>
              {r.cells.map((v, i) => (
                <td
                  key={columns[i]}
                  className={`p-2 text-center tabular-nums ${v ? "text-ink" : "text-muted/50"}`}
                  style={{ backgroundColor: v ? `rgb(0 180 200 / ${0.12 + 0.48 * (v / max)})` : "rgb(var(--line) / 0.04)" }}
                >
                  {nf(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One small chart per line, all on the same scale. */
function Trends({ steps, weekly, lines }: { steps: string[]; weekly: boolean; lines: { label: string; views: number[] }[] }) {
  const [hover, setHover] = useState<{ line: number; step: number } | null>(null);
  const max = Math.max(1, ...lines.flatMap((l) => l.views));
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
      {lines.map((l, i) => {
        const on = hover?.line === i ? hover.step : null;
        const peak = l.views.indexOf(Math.max(...l.views));
        const at = on ?? peak;
        return (
          <figure key={i} className="min-w-0">
            <figcaption>
              <span className="line-clamp-2 min-h-[2.5rem] text-sm leading-snug">{l.label}</span>
              <span className="mt-1 block text-xs tabular-nums text-muted">
                {on === null && "สูงสุด "}
                {weekly && "สัปดาห์ "}
                {day(steps[at])} · {nf(l.views[at])} ครั้ง
              </span>
            </figcaption>
            <div className="mt-2 flex h-16 items-end gap-0.5 border-b border-line/15" onMouseLeave={() => setHover(null)}>
              {l.views.map((v, s) => (
                <div key={s} className="flex h-full min-w-0 flex-1 items-end" onMouseEnter={() => setHover({ line: i, step: s })}>
                  <div
                    className={`w-full rounded-t ${s === at ? "bg-cyan" : "bg-cyan/50"}`}
                    style={{ height: v ? `max(3px, ${(v / max) * 100}%)` : 0 }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted">
              <span>{day(steps[0])}</span>
              <span>{day(steps[steps.length - 1])}</span>
            </div>
          </figure>
        );
      })}
    </div>
  );
}
