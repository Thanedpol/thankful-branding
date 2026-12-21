import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, PERSON_ID, breadcrumbJsonLd, jsonLdGraph } from "@/lib/seo";
import { YT_CHANNEL_URL, SERIES } from "@/lib/youtube";
import FollowLinks from "@/components/FollowLinks";
import EmailActions from "@/components/EmailActions";
import PartnerLogos from "@/components/PartnerLogos";
import { SOCIAL_SNAPSHOT, YT_SNAPSHOT, YOUTUBE_STUDIO, YT_PERIOD, EVENTS_COVERED, type Stat } from "@/lib/sponsor";
import { getYouTubeChannelStats } from "@/lib/youtube-stats";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, demoProfile } from "@/lib/demo-data";
import type { SiteProfile } from "@/lib/types";

/** "ขอใบเสนอราคา" button on both price cards. Off for now at the owner's
 *  request; set to true to bring it back. */
const SHOW_QUOTE_BUTTON = false;

/**
 * Sponsor / media kit page: who the audience is, real dated numbers, the
 * services with starting prices, how a sponsored job works, and contact.
 * Numbers live in src/lib/sponsor.ts so they can be refreshed in one place.
 */

export const revalidate = 3600;

const TITLE = "เปิดรับสปอนเซอร์ Influencer สาย AI รีวิว AI และสรุปงาน Event | Thankful";
const DESCRIPTION =
  "Thank Thanedpol Influencer สาย AI จากช่อง Thankful เปิดรับสปอนเซอร์ที่เป็นบริษัทไทยหรือบริษัทที่เปิดในไทย สรุปงาน Event ที่มีเรื่อง AI เริ่มต้น 5,000 บาท และคลิปสรุปแอปฯ หรือ Platform ที่มี AI เริ่มต้น 2,000 บาทต่อคลิป พร้อมตัวเลขผู้ติดตามและยอดวิวจริง";

// Who can sponsor: Thai companies, or foreign companies with an entity in Thailand.
const ELIGIBILITY =
  "สปอนเซอร์ต้องเป็นบริษัทที่จดทะเบียนในประเทศไทย หรือบริษัทต่างชาติที่มีบริษัทลูก สาขา หรือสำนักงานในไทย บริษัทที่ไม่มีที่ตั้งในไทย ยังไม่เปิดรับ";

// What sponsored work discloses, what needs the sponsor's agreement, and what stays private.
const DISCLOSURE: { title: string; items: string[] }[] = [
  {
    title: "บอกคนดูทุกครั้ง",
    items: [
      "เป็นงานที่ได้รับการสนับสนุน ทั้งในคลิป คำอธิบาย และติ๊กโปรโมทแบบชำระเงินในแพลตฟอร์ม",
      "ชื่อบริษัทหรือแบรนด์ที่สนับสนุน",
      "ข้อดีและข้อจำกัดที่เจอจากการใช้จริง",
    ],
  },
  {
    title: "เปิดเผยเมื่อตกลงกัน",
    items: [
      "โลโก้ ลิงก์ และโค้ดส่วนลด",
      "ฟีเจอร์ ราคา หรือข่าวที่ยังไม่ประกาศ เผยแพร่ตามวันที่สปอนเซอร์กำหนด",
      "ภาพ Session สไลด์ และบูธในงาน เฉพาะส่วนที่ผู้จัดให้ถ่าย",
      "ชื่อและภาพของ Speaker หรือพนักงาน",
    ],
  },
  {
    title: "ไม่เปิดเผย",
    items: [
      "ค่าตอบแทนและเงื่อนไขในใบเสนอราคา",
      "ข้อมูลภายในที่ได้รับระหว่างทำงาน",
      "ชื่อ เบอร์โทร และอีเมลของทีมที่ติดต่อ",
    ],
  },
];

// Win-win framing: what a sponsor can offer, and what they get back.
const WIN_GIVE: [string, string][] = [
  ["ค่าผลิตคอนเทนต์", "งาน Event เริ่มต้น 5,000 บาท คลิปแอปฯ หรือ Platform เริ่มต้น 2,000 บาท"],
  ["เชิญเข้างาน", "บัตรเข้างานหรือ Press pass ให้ไปสรุปงานของคุณจากในงานจริง"],
  ["เดินทางและที่พัก", "สำหรับงานต่างจังหวัดหรือต่างประเทศ"],
  ["ผลิตภัณฑ์หรือเครดิต", "ให้ลองแอปฯ หรือ Platform AI ตัวเต็ม เพื่อรีวิวตามที่ใช้จริง"],
];
const WIN_GET: [string, string][] = [
  ["คลิปไปถึงคนที่สนใจ AI", "ลงช่อง YouTube (TikTok / Instagram ตามที่ตกลงกัน) เป็นภาษาไทย"],
  ["คนที่ไม่ได้ไปงานก็รู้จักงานคุณ", "เล่า Session, Speaker, บูธ และผลิตภัณฑ์ใหม่ให้คนที่ไม่ได้ไปเข้าใจ"],
  ["ป้ายสปอนเซอร์ชัดเจน", "บอกคนดูตรงๆ ว่าได้รับการสนับสนุน ทั้งในคลิปและคำอธิบาย"],
  ["เสียงสะท้อนตามจริง", "ได้มุมมองจากคนที่ลองใช้จริง รวมข้อจำกัด เอาไปปรับสินค้าต่อได้"],
];

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/sponsor" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/sponsor`, type: "website" },
};

async function getProfile(): Promise<SiteProfile | null> {
  if (!isSupabaseConfigured()) return demoProfile;
  const { data } = await createPublicClient().from("site_profile").select("*").eq("id", 1).single();
  return (data as SiteProfile | null) ?? null;
}

// The services as vertical price cards. Every line is something already
// promised elsewhere on this page or agreed with the owner — no extras.
const SHARED_INCLUDED = [
  "ลงช่อง Thankful บน YouTube (TikTok / Instagram ตามที่ตกลงกัน)",
  "ติดป้ายบอกผู้ชมว่าเป็นงานที่ได้รับการสนับสนุน",
  "เล่าตามจริง รวมถึงข้อจำกัดของสินค้า",
];

const SERVICES = [
  {
    name: "สรุปงาน Event ที่มีเรื่อง AI",
    detail: "ไปงานจริง แล้วเล่าเป็นคลิปให้คนที่ไม่ได้ไปเข้าใจ",
    price: 5000,
    per: "งาน",
    spec: ["ครึ่งวัน หรือ เต็มวัน", "คลิปสรุปภาษาไทย"],
    included: [
      "เล่า Session, Speaker, บูธ และผลิตภัณฑ์ใหม่",
      "ลงช่อง Thankful บน YouTube (TikTok / Instagram ตามที่ตกลงกัน) หรือส่งงานผ่าน Products ของบริษัท",
      ...SHARED_INCLUDED.slice(1),
    ],
    excluded: [] as string[],
  },
  {
    name: "สรุปแอปฯ และ Platform ของแต่ละบริษัท",
    detail: "เล่าที่มาและความหมายของแอปฯ หรือ Platform นั้น เป็นภาษาไทยที่เข้าใจง่าย",
    price: 2000,
    per: "คลิป",
    spec: ["รับเฉพาะแอปฯ / Platform ที่มี AI", "1 คลิป"],
    included: ["เล่าที่มา ความหมาย และใช้ทำอะไร", ...SHARED_INCLUDED],
    excluded: ["แอปฯ หรือ Platform ที่ไม่มี AI — ไม่รีวิว", "รีวิวสินค้าเกี่ยวกับ Gadget AI — ยังไม่เปิดรับ"],
  },
];

const Check = () => (
  <svg aria-hidden viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-cyan" fill="none" stroke="currentColor" strokeWidth="2.2">
    <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Cross = () => (
  <svg aria-hidden viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m5.5 5.5 9 9m0-9-9 9" strokeLinecap="round" />
  </svg>
);

// Why work with Thankful — each point rests on something checkable on this
// site or the channel (topics, language, events already covered).
const WHY = [
  [
    "คนดูที่สนใจเรื่องนี้จริง",
    "ทุกคลิปของช่องเป็นเรื่อง AI ธุรกิจ และเทคโนโลยี คนที่ติดตามจึงเป็นคนที่อยากรู้เรื่องพวกนี้อยู่แล้ว",
  ],
  [
    "เล่าเรื่องยากเป็นภาษาไทยที่เข้าใจง่าย",
    "แปลศัพท์เทคนิคเป็นภาษาคน บอกว่าใช้ทำอะไร และมีผลกับธุรกิจอย่างไร ให้คนดูจบแล้วเอาไปใช้ต่อได้",
  ],
  [
    "ไปงานจริง สรุปจริง",
    "เคยสรุปงานมาแล้วหลายงาน ตั้งแต่งานธนาคารและงานนวัตกรรมองค์กร ไปจนถึงงานการตลาดและงานออกแบบ UX/UI ดูรายชื่อได้ด้านล่าง",
  ],
];

const STEPS = [
  ["ส่งรายละเอียด", "ทาง Messenger (แนะนำ) หรืออีเมล: ชื่อบริษัทที่จดทะเบียนในไทย งานหรือสินค้าคืออะไร อยากให้คนดูรู้อะไร และวันที่ต้องการ ก่อนส่งรายละเอียด สอบถามเพิ่มเติมได้"],
  ["รับใบเสนอราคา", "ระบุชิ้นงาน ช่องทางที่ลง ราคา และข้อมูลที่เปิดเผยได้ ตกลงกันก่อนเริ่มงาน"],
  ["ผลิตและเผยแพร่", "ลงในช่องทางที่ตกลงกัน พร้อมบอกคนดูว่าเป็นงานที่ได้รับการสนับสนุน"],
];

const thb = (n: number) => n.toLocaleString("th-TH");

// Messenger chat with facebook.com/Thankhuge2016 — the preferred way to get in touch.
const MESSENGER_URL = "https://m.me/Thankhuge2016";


function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line/10 bg-line/10 sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="bg-space p-4">
          <dt className="text-xs text-muted">{s.label}</dt>
          <dd className="mt-1">
            <span className="font-display text-2xl font-bold text-ink">{s.value}</span>
            <span className="mt-1 block font-mono text-[11px] text-muted">{s.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function SponsorPage() {
  const [profile, ytLive] = await Promise.all([getProfile(), getYouTubeChannelStats()]);
  // Live YouTube numbers when the channel page could be read, else the dated snapshot.
  const today = new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });
  const yt = ytLive ?? YT_SNAPSHOT;
  const ytNote = ytLive ? `อัปเดตอัตโนมัติ · ${today}` : `ณ ${YT_SNAPSHOT.asOf}`;
  const audience: Stat[] = [
    ...SOCIAL_SNAPSHOT,
    { value: yt.subscribers, label: "ผู้ติดตาม YouTube", note: `@Thankful2026 · ${ytNote}` },
    { value: yt.videos, label: "วิดีโอบน YouTube", note: ytNote },
  ];
  const youtubeStats: Stat[] = [
    { value: yt.views, label: "ยอดวิวรวมทั้งช่อง", note: ytNote },
    ...YOUTUBE_STUDIO.map((s) => ({ ...s, note: `${s.note} · ${YT_PERIOD}` })),
  ];

  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          {
            "@type": "WebPage",
            "@id": `${SITE_URL}/sponsor#webpage`,
            url: `${SITE_URL}/sponsor`,
            name: TITLE,
            description: DESCRIPTION,
            inLanguage: "th",
            about: { "@id": PERSON_ID },
          },
          ...SERVICES.map((s) => ({
            "@type": "Service",
            name: s.name,
            description: [s.detail, ...s.spec, ...s.excluded].join(" · "),
            provider: { "@id": PERSON_ID },
            areaServed: "TH",
            offers: {
              "@type": "Offer",
              priceSpecification: { "@type": "PriceSpecification", minPrice: s.price, priceCurrency: "THB" },
            },
          })),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Sponsor", path: "/sponsor" },
          ]),
        ])}
      />
      <Navbar />
      <main className="min-h-screen px-4 pb-16 pt-28 sm:px-6">
        <article className="reading-surface mx-auto w-full max-w-3xl">
          <div className="eyebrow">// Open for sponsors · Media Kit</div>
          <h1 className="font-display text-3xl font-bold leading-tight text-ink md:text-4xl">
            เปิดรับสปอนเซอร์
            <span className="mt-1 block text-2xl text-muted md:text-3xl">ให้คนไทยที่สนใจ AI รู้จักงานและแอปของคุณ</span>
          </h1>

          <p className="mt-8 text-lg leading-relaxed text-ink/90">
            ผมแต้ง (Thank Thanedpol) Influencer สาย AI จากช่อง Thankful อัปเดตข่าว AI และรีวิว AI ทั้งไทยและต่างประเทศ บน YouTube และ TikTok
            ให้คนที่สนใจ AI เข้าใจเรื่องใหม่ได้เร็ว และเอาไปใช้ได้จริง ถ้าคุณมีงาน Event แอปฯ หรือ Platform
            ที่อยากให้คนกลุ่มนี้รู้จัก มาร่วมงานกันครับ เป้าหมายคือให้ได้ประโยชน์ทั้งสองฝ่าย
            คุณได้คนที่ใช่รู้จักงานของคุณ ส่วนผมได้ออกไปทำคอนเทนต์จากงานจริงต่อไป
          </p>
          <p lang="en" className="mt-4 leading-relaxed text-muted">
            Thai influencer covering AI, with news updates and AI reviews. Sponsored event recaps and app or platform explainers for a
            Thai audience interested in AI, business and technology. Open only to Thai companies and companies
            operating in Thailand.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#contact" className="btn-neon">
              ติดต่อร่วมงาน ↓
            </a>
            <Link href="/work" className="btn-ghost">
              ดูตัวอย่างผลงาน
            </Link>
          </div>

          <section aria-labelledby="eligibility-h" className="mt-10 rounded-2xl border border-cyan/30 p-6">
            <h2 id="eligibility-h" className="font-display text-xl font-bold text-ink">
              รับเฉพาะบริษัทไทย หรือบริษัทที่เปิดในไทย
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/90">{ELIGIBILITY}</p>
          </section>

          <h2 className="mt-14 font-display text-2xl font-bold text-ink">ร่วมงานกันแบบ Win-Win</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            สปอนเซอร์ช่วยให้ผมไปงานและทำคอนเทนต์ได้ ส่วนผมทำให้งานหรือแอปฯ ของคุณไปถึงคนที่สนใจจริง
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <section aria-labelledby="win-give" className="rounded-xl border border-line/10 p-5">
              <h3 id="win-give" className="font-display text-base font-bold text-ink">
                สปอนเซอร์ช่วยได้
              </h3>
              <ul className="mt-3 space-y-3">
                {WIN_GIVE.map(([h, p]) => (
                  <li key={h}>
                    <p className="text-sm font-semibold text-ink">{h}</p>
                    <p className="text-sm leading-relaxed text-muted">{p}</p>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="win-get" className="rounded-xl border border-cyan/30 p-5">
              <h3 id="win-get" className="font-display text-base font-bold text-ink">
                สปอนเซอร์ได้กลับไป
              </h3>
              <ul className="mt-3 space-y-3">
                {WIN_GET.map(([h, p]) => (
                  <li key={h}>
                    <p className="text-sm font-semibold text-ink">{h}</p>
                    <p className="text-sm leading-relaxed text-muted">{p}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            งาน Event มีค่าผลิตเริ่มต้น 5,000 บาททุกงาน ส่วนบัตรเข้างาน ค่าเดินทาง ที่พัก และเครดิตทดลองใช้ เป็นสิ่งที่สปอนเซอร์ช่วยเพิ่ม ไม่ได้ใช้แทนค่าผลิต
          </p>

          <h2 className="mt-14 font-display text-2xl font-bold text-ink">ทำไมต้อง Thankful</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {WHY.map(([h, p]) => (
              <li key={h} className="rounded-xl border border-line/10 p-5">
                <h3 className="font-display text-base font-bold leading-snug text-ink">{h}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p}</p>
              </li>
            ))}
          </ul>

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">องค์กรที่เคยร่วมงานด้วย</h2>
          <PartnerLogos className="mt-4" />

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">ผู้ติดตาม</h2>
          <StatGrid stats={audience} />

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">ผลงานบน YouTube</h2>
          <p className="mt-1 font-mono text-xs text-muted">
            ยอดวิวรวมอัปเดตอัตโนมัติ · ตัวเลขอื่นจาก YouTube Studio {YT_PERIOD}
          </p>
          <StatGrid stats={youtubeStats} />

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">บริการและราคาเริ่มต้น</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {SERVICES.map((s, i) => (
              <article
                key={s.name}
                aria-labelledby={`svc-${i}`}
                className="flex flex-col rounded-2xl border border-line/15 bg-surface/[0.03] p-6"
              >
                <p className="font-mono text-[11px] text-cyan">0{i + 1}</p>
                <h3 id={`svc-${i}`} className="mt-1 font-display text-xl font-bold leading-snug text-ink sm:min-h-[3.5rem]">
                  {s.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted sm:min-h-[4.5rem]">{s.detail}</p>

                <p className="mt-5 flex items-end gap-2">
                  <span className="font-display text-4xl font-bold leading-none text-ink">฿{thb(s.price)}</span>
                  <span className="pb-0.5 text-xs leading-tight text-muted">
                    เริ่มต้น
                    <br />/ {s.per}
                  </span>
                </p>

                <ul className="mt-5 space-y-2 rounded-xl bg-surface/[0.06] p-4 text-sm text-ink/90">
                  {s.spec.map((line) => (
                    <li key={line} className="flex gap-2">
                      <span aria-hidden className="text-muted">
                        —
                      </span>
                      {line}
                    </li>
                  ))}
                </ul>

                {SHOW_QUOTE_BUTTON && (
                  <a
                    href={MESSENGER_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-neon mt-5 w-full justify-center"
                  >
                    ขอใบเสนอราคา ↗
                  </a>
                )}

                <ul className="mt-6 space-y-3 text-sm">
                  {s.included.map((line) => (
                    <li key={line} className="flex gap-2.5 leading-snug text-ink/90">
                      <Check />
                      {line}
                    </li>
                  ))}
                  {s.excluded.map((line) => (
                    <li key={line} className="flex gap-2.5 leading-snug text-muted">
                      <Cross />
                      <span>
                        <span className="sr-only">ไม่รวม: </span>
                        {line}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">
            อยากได้หลายชิ้นรวมกัน เช่น คลิปยาว + Shorts + โพสต์ TikTok และ Instagram ส่งรายละเอียดมาเพื่อขอใบเสนอราคา
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">งาน Event ที่เคยสรุป</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {EVENTS_COVERED.map((e) => (
              <li key={e} className="rounded-full border border-line/15 px-3 py-1 text-sm text-ink/90">
                {e}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            ดูทุกซีรีส์ ({SERIES.length} ซีรีส์) ได้ที่{" "}
            <a href={YT_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="text-cyan hover:underline">
              YouTube @Thankful2026
            </a>
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">วิธีทำงานร่วมกัน</h2>
          <ol className="mt-4 space-y-4">
            {STEPS.map(([h, p], i) => (
              <li key={h} className="flex gap-4">
                <span className="font-mono text-sm text-cyan">{i + 1}</span>
                <div>
                  <h3 className="font-semibold text-ink">{h}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">{p}</p>
                </div>
              </li>
            ))}
          </ol>

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">ข้อมูลอะไรเปิดเผยได้บ้าง</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {DISCLOSURE.map((d) => (
              <li key={d.title} className="rounded-xl border border-line/10 p-5">
                <h3 className="font-display text-base font-bold leading-snug text-ink">{d.title}</h3>
                <ul className="mt-3 space-y-2">
                  {d.items.map((item) => (
                    <li key={item} className="text-sm leading-relaxed text-muted">
                      {item}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            ส่วนที่ต้องตกลงกัน ระบุไว้ในใบเสนอราคาก่อนเริ่มงาน ถ้าไม่ได้ระบุ จะไม่เปิดเผย
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-ink">กติกาที่ยึดเสมอ</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
            <li>รับเฉพาะสปอนเซอร์ที่เป็นบริษัทไทย หรือบริษัทต่างชาติที่มีบริษัทลูก สาขา หรือสำนักงานในไทย</li>
            <li>ทุกงานที่ได้รับการสนับสนุน บอกคนดูชัดเจน ทั้งในคลิปและคำอธิบาย และติ๊ก “มีการโปรโมทแบบชำระเงิน” ในแพลตฟอร์ม</li>
            <li>เล่าตามจริง รวมถึงข้อจำกัดของสินค้า เพราะความน่าเชื่อถือคือสิ่งที่ทำให้คนดูฟัง</li>
          </ul>

          <section id="support" aria-labelledby="support-h" className="mt-14 scroll-mt-28 rounded-2xl border border-line/15 p-6 sm:p-8">
            <h2 id="support-h" className="font-display text-xl font-bold text-ink">
              สนับสนุนช่องแบบรายบุคคล
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              ถ้าคลิปของ Thankful ช่วยให้คุณเข้าใจ AI มากขึ้น ฝากกดถูกใจ และกดติดตามช่องทางที่คุณใช้ได้เลยครับ
              แค่นี้ก็ช่วยให้คลิปไปถึงคนอื่นได้มากขึ้นแล้ว
            </p>
            <FollowLinks className="mt-5" />
          </section>

          <section id="contact" className="mt-8 scroll-mt-28 rounded-2xl border border-cyan/30 p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-ink">เริ่มคุยกันได้เลย</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              ก่อนส่งรายละเอียด สามารถสอบถามเพิ่มเติมได้ ส่งรายละเอียดงานมาทาง Messenger (แนะนำ) หรืออีเมล ข้อมูลสำหรับสื่อ (ประวัติ รูป โลโก้) อยู่ที่{" "}
              <Link href="/press-kit" className="text-cyan hover:underline">
                Press Kit
              </Link>
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="btn-neon">
                ทัก Messenger ↗
              </a>
              <span className="font-mono text-[11px] text-cyan">แนะนำ · facebook.com/Thankhuge2016</span>
            </div>
            <p className="mt-6 font-mono text-[11px] text-muted">หรือทางอีเมล</p>
            <EmailActions className="mt-2" subject="Sponsor / ร่วมงานกับ Thankful" />
          </section>
        </article>
      </main>
      <Footer social={profile?.social_links} />
    </>
  );
}
