import type { Metadata } from "next";
import Image from "@/components/SmartImage";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, PERSON_ID, breadcrumbJsonLd, jsonLdGraph } from "@/lib/seo";
import { WEBSITES, WEBSITES_CHECKED } from "@/lib/websites";
import { shotSrc } from "@/lib/website-shots";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, demoProfile } from "@/lib/demo-data";
import type { SiteProfile } from "@/lib/types";

/** Every website Thank built: screenshot, short detail, links to the
 *  live site and its code. The list lives in src/lib/websites.ts. */

export const revalidate = 3600;

const TITLE = "เว็บไซต์ที่สร้างเอง ภาษาไทยถิ่น ภาษาต่างประเทศ คณิต วิทย์ AI ประวัติศาสตร์ และแอปรัฐ | Thankful";
const DESCRIPTION = `รวม ${WEBSITES.length} เว็บไซต์ที่คุณแต้ง Thank Thanedpol สร้างเอง ได้แก่ ${WEBSITES.map((w) => w.name).join(", ")} เปิดใช้ได้ฟรี`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/websites" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/websites`, type: "website" },
};

async function getProfile(): Promise<SiteProfile | null> {
  if (!isSupabaseConfigured()) return demoProfile;
  const { data } = await createPublicClient().from("site_profile").select("*").eq("id", 1).single();
  return (data as SiteProfile | null) ?? null;
}

export default async function WebsitesPage() {
  const profile = await getProfile();

  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          {
            "@type": "CollectionPage",
            "@id": `${SITE_URL}/websites#webpage`,
            url: `${SITE_URL}/websites`,
            name: TITLE,
            description: DESCRIPTION,
            inLanguage: "th",
            dateModified: WEBSITES_CHECKED,
            about: { "@id": PERSON_ID },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: WEBSITES.length,
              itemListElement: WEBSITES.map((w, i) => ({
                "@type": "ListItem",
                position: i + 1,
                item: {
                  "@type": "WebSite",
                  name: w.name,
                  url: w.url,
                  description: `${w.kind} ${w.detail}`,
                  image: `${SITE_URL}${shotSrc(w)}`,
                  isAccessibleForFree: true,
                  creator: { "@id": PERSON_ID },
                },
              })),
            },
          },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Websites", path: "/websites" },
          ]),
        ])}
      />
      <Navbar />
      <main className="min-h-screen px-4 pb-16 pt-28 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          <div className="space-plate mb-10">
            <p className="eyebrow">// เว็บไซต์ของผม</p>
            <h1 className="font-display text-3xl font-bold md:text-4xl text-gradient">เว็บไซต์ที่ผมสร้างเอง</h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted">
              ทุกเว็บเปิดใช้ได้ฟรี ไม่ต้องสมัคร
            </p>
          </div>

          <ul className="grid gap-6 md:grid-cols-2">
            {WEBSITES.map((w, i) => (
              <li key={w.id} className="glass flex flex-col overflow-hidden">
                {/* The picture opens the site too; the button below is the one
                    keyboard and screen-reader users get. */}
                <a
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={-1}
                  aria-hidden
                  className="group block overflow-hidden border-b border-line/10"
                >
                  <Image
                    src={shotSrc(w)}
                    alt=""
                    width={1200}
                    height={750}
                    priority={i < 2}
                    sizes="(max-width: 768px) 100vw, 560px"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </a>
                <div className="flex flex-1 flex-col p-6">
                  <h2 className="font-display text-xl font-bold text-ink">{w.name}</h2>
                  <p className="mt-1 text-sm font-medium text-cyan">{w.kind}</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{w.detail}</p>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {w.facts.map((f) => (
                      <li key={f} className="tag">
                        {f}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-6">
                    <a
                      href={w.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`เปิดเว็บ ${w.name} (แท็บใหม่)`}
                      className="btn-neon w-full"
                    >
                      เปิดเว็บ ↗
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>

        </div>
      </main>
      <Footer social={profile?.social_links} />
    </>
  );
}
