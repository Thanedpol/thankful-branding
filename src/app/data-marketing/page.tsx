import type { Metadata } from "next";
import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, PERSON_ID, BRAND_ID, breadcrumbJsonLd, jsonLdGraph } from "@/lib/seo";
import {
  COURSES,
  DATA_CHECKED,
  EDUZONES_URL,
  FIELDS,
  HEADLINES,
  INSTITUTIONS,
  NEW_STUDENTS,
  OTHER_SOURCES,
  PORTAL_URL,
  PRIMARY_SOURCES,
  SCENARIO_DROPS,
  SKILL_GAPS,
  STORY,
  STUDENTS,
  STUDENTS_BEFORE,
  WITHOUT_STUDENTS,
  WITH_STUDENTS,
  WITH_STUDENTS_BEFORE,
} from "@/lib/data-marketing";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, demoProfile } from "@/lib/demo-data";
import type { SiteProfile } from "@/lib/types";

/** Data & Marketing: one data story, told as news and then read as a marketer.
 *  Every figure comes from src/lib/data-marketing.ts. */

export const revalidate = 3600;

const TITLE = `${STORY.title} | Data & Marketing | Thankful`;

export const metadata: Metadata = {
  title: TITLE,
  description: STORY.description,
  alternates: { canonical: STORY.path },
  openGraph: {
    title: STORY.title,
    description: STORY.description,
    url: `${SITE_URL}${STORY.path}`,
    type: "article",
    publishedTime: DATA_CHECKED,
    images: ["/opengraph-image"],
  },
};

async function getProfile(): Promise<SiteProfile | null> {
  if (!isSupabaseConfigured()) return demoProfile;
  const { data } = await createPublicClient().from("site_profile").select("*").eq("id", 1).single();
  return (data as SiteProfile | null) ?? null;
}

const num = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (part: number, whole: number) => (part / whole) * 100;
const signed = (n: number, digits = 0) => `${n > 0 ? "+" : "−"}${num(Math.abs(n), digits)}`;

// Two chart colours, checked for contrast and colour-blind readers in both themes.
const BLUE = "bg-[#0080a8] dark:bg-[#0e9fb8]";
const AMBER = "bg-[#b45309] dark:bg-[#c98500]";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-14 scroll-mt-24">
      <h2 className="font-display text-2xl font-bold leading-snug text-ink md:text-3xl">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-ink/85">{children}</div>
    </section>
  );
}

function Chart({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <figure className="glass !my-6 p-4 sm:p-6">
      <figcaption className="font-display text-base font-semibold text-ink">{title}</figcaption>
      <div className="mt-5">{children}</div>
      {note && <p className="mt-5 text-sm leading-relaxed text-muted">{note}</p>}
    </figure>
  );
}

/** One horizontal bar. `detail` shows on hover; nothing in it is missing from the text or tables. */
function Bar({ name, share, label, detail, colour = BLUE }: { name: string; share: number; label: string; detail?: string; colour?: string }) {
  return (
    <li className="group relative">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink/85">{name}</span>
        <span className="shrink-0 font-semibold tabular-nums text-ink">{label}</span>
      </div>
      <div className="h-3 bg-surface/[0.07]">
        <div className={`h-full rounded-r ${colour} transition-opacity group-hover:opacity-80`} style={{ width: `${share}%` }} />
      </div>
      {detail && (
        <span className="pointer-events-none absolute -top-7 right-0 z-10 hidden whitespace-nowrap rounded-md border border-line/15 bg-space-light px-2.5 py-1 text-xs text-ink shadow-lg group-hover:block">
          {detail}
        </span>
      )}
    </li>
  );
}

function SourceList({ items }: { items: { name: string; note: string; url: string }[] }) {
  return (
    <ul className="space-y-3 text-sm">
      {items.map((s) => (
        <li key={s.url}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-cyan underline underline-offset-4">
            {s.name}
          </a>
          <span className="block text-muted">{s.note}</span>
        </li>
      ))}
    </ul>
  );
}

const th = "py-2 pr-3 text-left font-semibold text-ink";
const thNum = "py-2 pl-3 text-right font-semibold text-ink";
const td = "py-2.5 pr-3 text-ink/85";
const tdNum = "whitespace-nowrap py-2.5 pl-3 text-right tabular-nums text-ink/85";

export default async function DataMarketingPage() {
  const profile = await getProfile();
  const newMax = Math.max(...NEW_STUDENTS.map((y) => y.value));
  const noneShare = pct(WITHOUT_STUDENTS, COURSES);
  const perCourse = STUDENTS / WITH_STUDENTS;
  const perCourseBefore = STUDENTS_BEFORE / WITH_STUDENTS_BEFORE;
  const byRate = [...INSTITUTIONS].sort((a, b) => b.none / b.all - a.none / a.all);
  const byCount = [...INSTITUTIONS].sort((a, b) => b.none - a.none);
  const mostNone = byCount[0].none;

  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          {
            "@type": "Article",
            "@id": `${SITE_URL}${STORY.path}#article`,
            headline: STORY.title,
            description: STORY.description,
            url: `${SITE_URL}${STORY.path}`,
            mainEntityOfPage: `${SITE_URL}${STORY.path}`,
            image: `${SITE_URL}/opengraph-image`,
            inLanguage: "th",
            articleSection: "Data & Marketing",
            datePublished: DATA_CHECKED,
            dateModified: DATA_CHECKED,
            author: { "@id": PERSON_ID },
            publisher: { "@id": BRAND_ID },
            citation: [...PRIMARY_SOURCES, ...OTHER_SOURCES].map((s) => ({ "@type": "CreativeWork", name: s.name, url: s.url })),
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Data & Marketing", path: STORY.path },
          ]),
        ])}
      />
      <Navbar />
      <main className="min-h-screen px-4 pb-16 pt-28 sm:px-6">
        <article className="space-plate mx-auto w-full max-w-3xl">
          <p className="eyebrow">// Data &amp; Marketing</p>
          <h1 className="font-display text-3xl font-bold leading-snug text-ink md:text-4xl md:leading-snug">{STORY.title.replace("44,520 คน", "")}
            <span className="whitespace-nowrap">44,520 คน</span>
          </h1>
          <p className="mt-4 text-sm text-muted">
            Thank Thanedpol · <time dateTime={DATA_CHECKED}>21 ธันวาคม 2569</time> · ข้อมูล ณ 14 พฤศจิกายน 2569
          </p>

          <div className="mt-6 space-y-4 text-lg leading-relaxed text-ink/90">
            <p>
              ปีการศึกษา 2569 ภาคเรียนที่ 1 มหาวิทยาลัยไทยมีหลักสูตรเพิ่มขึ้น 255 หลักสูตร แต่มีนักศึกษาลดลง 44,520 คน
              และเกือบ 1 ใน 5 ของหลักสูตรทั้งหมดไม่มีนักศึกษาอยู่เลย
            </p>
            <p className="text-base text-ink/85">
              ผม Thank เห็นประเด็นนี้จาก{" "}
              <a href={EDUZONES_URL} target="_blank" rel="noopener noreferrer" className="text-cyan underline underline-offset-4">
                Eduzones Data Insight
              </a>{" "}
              เลยกลับไปเปิด Dashboard ของสำนักงานปลัดกระทรวง อว. (สป.อว.) แล้วลองอ่านตัวเลขอีกรอบด้วยมุมการตลาด
            </p>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-3">
            {HEADLINES.map((h) => {
              const diff = h.value - h.before;
              return (
                <div key={h.label} className="glass p-3.5 sm:p-5">
                  <dt className="text-sm text-muted">{h.label}</dt>
                  <dd className="mt-1 text-xl font-semibold text-ink sm:text-3xl">{num(h.value)}</dd>
                  <dd className="mt-1 text-xs leading-relaxed text-ink/75 sm:text-sm">
                    {signed(diff)} {h.unit} ({signed(pct(diff, h.before), 2)}%)
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            เทียบกับภาคเรียนที่ 1 ปีการศึกษา 2568 ที่มา{" "}
            <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="text-cyan underline underline-offset-4">
              BI Dashboard ของ สป.อว.
            </a>{" "}
            ซึ่งเป็นข้อมูลปฐมภูมิจากหน่วยงานราชการ
          </p>

          <Section id="new-students" title="นักศึกษาเข้าใหม่ลดลงครั้งแรกนับจากปี 2564">
            <p>
              หลังจากปี 2564 ยอดนักศึกษาเข้าใหม่เพิ่มขึ้นทุกปีจนแตะ 549,807 คนในปี 2568 แล้วลดลงมาเหลือ 525,851 คนในปีนี้
              หายไป 23,956 คน หรือ 4.36%
            </p>
            <Chart title="นักศึกษาเข้าใหม่ ภาคเรียนที่ 1 (คน)">
              <ol className="flex h-56 items-end border-b border-line/20 sm:gap-5">
                {NEW_STUDENTS.map((y, i) => (
                  <li key={y.year} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                    <span className="mb-1.5 text-[10px] font-semibold tracking-tight text-ink sm:text-sm sm:tracking-normal">{num(y.value)}</span>
                    <span
                      className={`w-6 rounded-t ${i === NEW_STUDENTS.length - 1 ? AMBER : BLUE}`}
                      style={{ height: `${(y.value / newMax) * 85}%` }}
                    />
                    <span className="sr-only">ปี {y.year}</span>
                  </li>
                ))}
              </ol>
              <div aria-hidden className="mt-2 flex text-center text-xs text-muted sm:gap-5 sm:text-sm">
                {NEW_STUDENTS.map((y) => (
                  <span key={y.year} className="flex-1">
                    {y.year}
                  </span>
                ))}
              </div>
            </Chart>
            <p>
              ลดปีเดียวยังสรุปเป็นขาลงไม่ได้ ยอดปีนี้ยังสูงกว่าปี 2564 อยู่ 25.14%
              ส่วนนักศึกษาปัจจุบัน 2,018,317 คน ก็ยังมากกว่าปี 2567 ที่มี 1,903,531 คน
            </p>
          </Section>

          <Section id="empty-programmes" title="3,283 หลักสูตรไม่มีนักศึกษา">
            <p>
              จาก 18,013 หลักสูตร มี 14,730 หลักสูตรที่มีนักศึกษา และ 3,283 หลักสูตรที่ไม่มี คิดเป็น {num(noneShare, 2)}%
              เพิ่มจากปีก่อนที่ 17.85%
            </p>
            <Chart title="หลักสูตรทั้งหมด 18,013 หลักสูตร">
              <div
                role="img"
                aria-label={`มีนักศึกษา ${num(WITH_STUDENTS)} หลักสูตร ${num(100 - noneShare, 2)}% ไม่มีนักศึกษา ${num(WITHOUT_STUDENTS)} หลักสูตร ${num(noneShare, 2)}%`}
                className="flex h-7 gap-0.5 text-[11px] font-semibold leading-7 sm:text-xs text-white"
              >
                <span className={`${BLUE} rounded px-2`} style={{ width: `${100 - noneShare}%` }}>
                  {num(100 - noneShare, 2)}%
                </span>
                <span className={`${AMBER} rounded px-1 sm:px-2 dark:text-black`} style={{ width: `${noneShare}%` }}>
                  <span className="hidden sm:inline">{num(noneShare, 2)}%</span>
                </span>
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink/85">
                <li className="flex items-center gap-2">
                  <span className={`h-3 w-3 rounded-sm ${BLUE}`} /> มีนักศึกษา {num(WITH_STUDENTS)} ({num(100 - noneShare, 2)}%)
                </li>
                <li className="flex items-center gap-2">
                  <span className={`h-3 w-3 rounded-sm ${AMBER}`} /> ไม่มีนักศึกษา {num(WITHOUT_STUDENTS)} ({num(noneShare, 2)}%)
                </li>
              </ul>
            </Chart>
            <p>
              คำว่า “ไม่มีนักศึกษา” ในฐานข้อมูลไม่ได้แปลว่าหลักสูตรถูกยกเลิก ไม่มีคุณภาพ หรือเปิดรับแล้วไม่มีใครสมัคร
              บางหลักสูตรอาจเพิ่งอนุมัติ งดรับ หรือกำลังทยอยปิด ข้อมูลชุดนี้ยังแยกสาเหตุให้ไม่ได้
            </p>
            <p>
              ปริญญาตรีมีหลักสูตรที่ไม่มีนักศึกษามากที่สุด 1,944 หลักสูตร หรือ 59.21% ของทั้งหมดที่ไม่มีนักศึกษา
              ส่วนหนึ่งเพราะปริญญาตรีมีหลักสูตรมากที่สุดอยู่แล้วคือ 10,328 หลักสูตร
            </p>
          </Section>

          <Section id="institutions" title="เอกชนมีอัตราสูงกว่า แต่มหาวิทยาลัยในกำกับมีจำนวนมากกว่า">
            <p>
              ใน 4 กลุ่มที่ผมอ่านค่าจาก Dashboard ได้ มหาวิทยาลัยเอกชนมีสัดส่วนหลักสูตรที่ไม่มีนักศึกษา 21.88%
              สูงกว่าค่าเฉลี่ยประเทศ แต่ถ้านับเป็นจำนวน มหาวิทยาลัยในกำกับของรัฐมี 1,024 หลักสูตร มากกว่าเอกชนที่มี 613
            </p>
            <div className="!my-6 grid gap-4 sm:grid-cols-2 [&>figure]:!my-0">
              <Chart title="สัดส่วนที่ไม่มีนักศึกษา" note="ความยาวเต็มแถบเท่ากับ 25%">
                <ul className="space-y-4">
                  {byRate.map((i) => (
                    <Bar
                      key={i.name}
                      name={i.name}
                      share={pct(i.none, i.all) * 4}
                      label={`${num(pct(i.none, i.all), 2)}%`}
                      detail={`${num(i.none)} จาก ${num(i.all)} หลักสูตร`}
                    />
                  ))}
                </ul>
              </Chart>
              <Chart title="จำนวนหลักสูตรที่ไม่มีนักศึกษา" note="ความยาวเต็มแถบเท่ากับ 1,024 หลักสูตร">
                <ul className="space-y-4">
                  {byCount.map((i) => (
                    <Bar
                      key={i.name}
                      name={i.name}
                      share={pct(i.none, mostNone)}
                      label={num(i.none)}
                      detail={`${num(pct(i.none, i.all), 2)}% ของ ${num(i.all)} หลักสูตร`}
                      colour={AMBER}
                    />
                  ))}
                </ul>
              </Chart>
            </div>
            <p>
              สถาบันกลุ่มที่เหลือรวมกันมี 3,093 หลักสูตร และไม่มีนักศึกษา 769 หลักสูตร หรือ 24.86%
              ยอดนี้มาจากการเอายอดรวมประเทศหัก 4 กลุ่มข้างต้น จึงไม่ใช่สถาบันประเภทเดียว
            </p>
            <details className="text-sm">
              <summary className="cursor-pointer py-1 text-cyan">ดูตัวเลขเป็นตาราง</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead className="border-b border-line/20">
                    <tr>
                      <th className={th}>กลุ่มมหาวิทยาลัย</th>
                      <th className={thNum}>ทั้งหมด</th>
                      <th className={thNum}>ไม่มี นศ.</th>
                      <th className={thNum}>สัดส่วน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/10">
                    {byRate.map((i) => (
                      <tr key={i.name}>
                        <td className={td}>{i.name}</td>
                        <td className={tdNum}>{num(i.all)}</td>
                        <td className={tdNum}>{num(i.none)}</td>
                        <td className={tdNum}>{num(pct(i.none, i.all), 2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Section>

          <Section id="fields" title="สายธุรกิจ บริหาร และกฎหมายว่างมากกว่าค่าเฉลี่ย">
            <Chart
              title="สัดส่วนหลักสูตรที่ไม่มีนักศึกษา แยกตามกลุ่มสาขา"
              note={`เทียบกับค่าเฉลี่ยทั้งประเทศ ${num(noneShare, 2)}% ความยาวเต็มแถบเท่ากับ 25% กราฟนี้มีเฉพาะ 5 กลุ่มที่ผมอ่านค่าจาก Dashboard ได้ ไม่ใช่อันดับครบทุกสาขา`}
            >
              <ul className="space-y-4">
                {FIELDS.map((f) => (
                  <Bar key={f.name} name={f.name} share={f.rate * 4} label={`${num(f.rate, 2)}%`} />
                ))}
              </ul>
            </Chart>
            <p>
              ตัวเลขนี้ไม่ได้บอกว่าสายธุรกิจหมดความนิยม เพราะกลุ่มเดียวกันยังมีนักศึกษา 653,920 คน มากที่สุดในทุกกลุ่มสาขา
              คนยังเรียนเยอะ แต่มีหลักสูตรจำนวนหนึ่งที่ไม่มีคนเรียนอยู่พร้อมกัน
            </p>
          </Section>

          <Section id="marketing" title="อ่านตัวเลขนี้แบบนักการตลาด">
            <h3 className="!mt-6 font-display text-lg font-semibold text-ink">สินค้าเพิ่ม แต่ลูกค้าลด</h3>
            <p>
              ถ้ามองหลักสูตรเป็นสินค้า ปีนี้มีสินค้าเพิ่ม 1.44% แต่ลูกค้าหายไป 2.16%
              เมื่อหารนักศึกษาด้วยหลักสูตรที่มีคนเรียน จะเหลือเฉลี่ย {num(perCourse, 1)} คนต่อหลักสูตร จาก {num(perCourseBefore, 1)}{" "}
              คนในปีก่อน การเปิดหลักสูตรใหม่จึงควรเริ่มจากหลักฐานว่ามีคนอยากเรียนจริง
            </p>

            <h3 className="!mt-8 font-display text-lg font-semibold text-ink">อย่าดูแค่เปอร์เซ็นต์</h3>
            <p>
              เอกชนมีอัตราสูงกว่า แต่มหาวิทยาลัยในกำกับมีจำนวนมากกว่า ทีมการตลาดเจอเรื่องแบบนี้บ่อย
              แคมเปญที่ Conversion ต่ำสุดอาจไม่ใช่แคมเปญที่เสียโอกาสมากที่สุด ต้องวางอัตรากับจำนวนไว้คู่กันก่อนเลือกว่าจะแก้ตรงไหน
            </p>

            <h3 className="!mt-8 font-display text-lg font-semibold text-ink">กลุ่มเป้าหมายไม่ได้มีแค่เด็ก ม.6</h3>
            <p>
              ระหว่างปี 2565 ถึง 2567 สัดส่วนประชากรอายุ 0 ถึง 14 ปีลดจาก 16.1% เหลือ 15.2% ส่วนคนอายุ 60 ปีขึ้นไปเพิ่มจาก 19.2% เป็น
              20.8% ขณะเดียวกันผลประเมินของ World Bank กสศ. และธรรมศาสตร์ก็พบว่าคนไทยวัย 15 ถึง 64 ปีจำนวนมากยังขาดทักษะพื้นฐาน
            </p>
            <Chart
              title="คนไทยอายุ 15 ถึง 64 ปีที่มีทักษะต่ำกว่าเกณฑ์"
              note="รายงานเผยแพร่ปี 2567 สำรวจประชากรทั่วไป ไม่ใช่นักศึกษา และไม่ได้แปลว่าทุกคนพร้อมสมัครเรียน"
            >
              <ul className="space-y-4">
                {SKILL_GAPS.map((s) => (
                  <Bar key={s.name} name={s.name} share={s.rate} label={`${num(s.rate, 1)}%`} />
                ))}
              </ul>
            </Chart>
            <p>
              ผมมองว่านี่คือตลาดที่ใหญ่กว่าเด็กจบใหม่ โจทย์ต่อไปของมหาวิทยาลัยคือทำให้คนทุกวัยกลับมาเป็นผู้เรียน
              เช่น หลักสูตรสั้น การสะสมหน่วยกิต และวิชาที่ออกแบบร่วมกับนายจ้าง
            </p>
          </Section>

          <Section id="what-to-do" title="หลักสูตรแบบไหนควรทำอะไร">
            <p>
              ตารางนี้ใช้ช่วยคิด ไม่ใช่เกณฑ์ทางการ โดยดูสองเรื่องคู่กันคือมีคนอยากเรียนแค่ไหน
              และหลักสูตรสำคัญต่อประเทศหรือชุมชนแค่ไหน
            </p>
            <div className="glass !my-6 overflow-x-auto p-5 text-sm sm:p-6">
              <table className="w-full border-collapse">
                <thead className="border-b border-line/20">
                  <tr>
                    <th className={th}>คนอยากเรียน</th>
                    <th className={th}>ความสำคัญ</th>
                    <th className={th}>ทางเลือก</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/10 align-top">
                  {[
                    ["มาก", "สูง", "ขยาย", "ลงทุนเพิ่มเมื่อผลลัพธ์ของผู้เรียนดีและทีมพร้อม"],
                    ["น้อย", "สูง", "รักษาไว้", "ใช้วิชา ห้องแล็บ หรืออาจารย์ร่วมกับที่อื่น"],
                    ["มาก", "ไม่สูง", "ออกแบบใหม่", "ปรับรูปแบบเรียน หรือทำร่วมกับภาคธุรกิจ"],
                    ["น้อย", "ไม่สูง", "ทบทวน", "ดูย้อนหลังหลายรุ่น ก่อนพักรับหรือรวมหลักสูตร"],
                  ].map(([demand, value, choice, how]) => (
                    <tr key={choice}>
                      <td className={td}>{demand}</td>
                      <td className={td}>{value}</td>
                      <td className="py-2.5 text-ink/85">
                        <strong className="block font-semibold text-ink">{choice}</strong>
                        {how}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>ถ้าเริ่มพรุ่งนี้ ผมจะแบ่งงาน 90 วันแรกแบบนี้</p>
            <ol className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-cyan">
              <li>
                <strong className="text-ink">วันที่ 1 ถึง 30</strong> แยกหลักสูตรที่ไม่มีนักศึกษาออกเป็นเพิ่งเปิด งดรับ ทยอยปิด
                และเปิดรับแล้วแต่ไม่มีคนเรียน
              </li>
              <li>
                <strong className="text-ink">วันที่ 31 ถึง 60</strong> คุยกับผู้เรียน ศิษย์เก่า และนายจ้าง
                ว่าทำไมเลือกหรือไม่เลือก พร้อมดูว่าคนหลุดไปช่วงไหน ตั้งแต่สมัครจนถึงลงทะเบียน
              </li>
              <li>
                <strong className="text-ink">วันที่ 61 ถึง 90</strong> ทดลองเปิดวิชาสั้นๆ หรือหลักสูตรร่วม
                แล้ววัดคนสมัครจริง อัตราเรียนจบ และทักษะที่ได้
              </li>
            </ol>
          </Section>

          <Section id="scenario" title="ถ้านักศึกษาลดลงอีก จะเหลือกี่คนต่อหลักสูตร">
            <p>
              ผมลองคำนวณโดยให้จำนวนหลักสูตรที่มีนักศึกษาคงที่ 14,730 หลักสูตร แล้วลดนักศึกษาลงทีละ 5%
              ตารางนี้เป็นสถานการณ์สมมติ ไม่ใช่การคาดการณ์
            </p>
            <div className="glass !my-6 overflow-x-auto p-5 text-sm sm:p-6">
              <table className="w-full border-collapse">
                <thead className="border-b border-line/20">
                  <tr>
                    <th className={th}>สมมติว่าลดลง</th>
                    <th className={thNum}>นักศึกษา (คน)</th>
                    <th className={thNum}>คนต่อหลักสูตร</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/10">
                  {SCENARIO_DROPS.map((d) => {
                    const left = STUDENTS * (1 - d / 100);
                    return (
                      <tr key={d}>
                        <td className={td}>{d === 0 ? "ปัจจุบัน" : `${d}%`}</td>
                        <td className={tdNum}>{num(left)}</td>
                        <td className={tdNum}>{num(left / WITH_STUDENTS, 1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p>คนต่อหลักสูตรเป็นค่าเฉลี่ยทั้งระบบ ไม่ใช่ขนาดห้องเรียน และใช้ตัดสินมหาวิทยาลัยรายแห่งไม่ได้</p>
          </Section>

          <Section id="notes" title="ก่อนนำตัวเลขไปใช้">
            <ul className="list-disc space-y-3 pl-6 marker:text-cyan">
              <li>
                Eduzones รายงาน 18,009 หลักสูตร และไม่มีนักศึกษา 3,280 หลักสูตร จากข้อมูล ณ 8 พ.ย. 2569
                ส่วนบทความนี้ใช้ข้อมูล ณ 14 พ.ย. 2569 ตัวเลขจึงต่างกันเล็กน้อย
              </li>
              <li>หลักสูตรเพิ่มกับนักศึกษาลดเกิดขึ้นในปีเดียวกัน แต่ข้อมูลนี้พิสูจน์ไม่ได้ว่าเรื่องหนึ่งทำให้เกิดอีกเรื่อง</li>
              <li>
                คณะกรรมการการอุดมศึกษา (กกอ.) และคณะกรรมการมาตรฐานการอุดมศึกษา (กมอ.) ประชุมวาระพิเศษเมื่อ 17 ธ.ค. 2569
                คุยเรื่องหลักสูตรที่ยืดหยุ่นขึ้น การทำงานร่วมกับภาคอุตสาหกรรม และทักษะ AI
                ข่าวทางการไม่ได้พูดถึงการสั่งปิดหลักสูตรที่ไม่มีนักศึกษา
              </li>
            </ul>
          </Section>

          <Section id="sources" title="แหล่งข้อมูล">
            <h3 className="font-display text-lg font-semibold text-ink">ข้อมูลปฐมภูมิจากหน่วยงานราชการ</h3>
            <p className="text-sm">
              ตัวเลขหลักสูตรและนักศึกษาในบทความนี้อ่านจาก Dashboard ของ สป.อว. โดยตรง เลือกปีการศึกษา 2569 ภาคการศึกษา 1
              แล้วตรวจสอบเองได้
            </p>
            <SourceList items={PRIMARY_SOURCES} />
            <h3 className="!mt-8 font-display text-lg font-semibold text-ink">ข่าวและรายงานประกอบ</h3>
            <SourceList items={OTHER_SOURCES} />
          </Section>
        </article>
      </main>
      <Footer social={profile?.social_links} />
    </>
  );
}
