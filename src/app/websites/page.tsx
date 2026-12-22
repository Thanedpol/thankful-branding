import type { Metadata } from "next";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, PERSON_ID, breadcrumbJsonLd, jsonLdGraph } from "@/lib/seo";
import { GITHUB_URL } from "@/lib/social";
import { WEBSITES, WEBSITES_CHECKED } from "@/lib/websites";
import { shotSrc } from "@/lib/website-shots";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured, demoProfile } from "@/lib/demo-data";
import type { SiteProfile } from "@/lib/types";

/** Every website Thank built: screenshot, short detail, links to the
 *  live site and its code. The list lives in src/lib/websites.ts. */

export const revalidate = 3600;

const TITLE = "เว็บไซต์ที่สร้างเอง ภาษาไทยถิ่น ภาษาต่างประเทศ คณิต วิทย์ AI ประวัติศาสตร์ และแอปรัฐ | Thankful";
const DESCRIPTION = `รวม ${WEBSITES.length} เว็บไซต์ที่คุณแต้ง Thank Thanedpol สร้างเอง ได้แก่ ${WEBSITES.map((w) => w.name).join(", ")} เปิดใช้ได้ฟรี พร้อมลิงก์โค้ดบน GitHub`;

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
                  sameAs: w.github,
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
              ทุกเว็บเปิดใช้ได้ฟรี และดูโค้ดได้บน GitHub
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
                  <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
                    <a
                      href={w.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`เปิดเว็บ ${w.name} (แท็บใหม่)`}
                      className="btn-neon !px-3"
                    >
                      เปิดเว็บ ↗
                    </a>
                    <a
                      href={w.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`โค้ดของ ${w.name} บน GitHub (แท็บใหม่)`}
                      className="btn-ghost !px-3"
                    >
                      <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden>
                        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
                      </svg>
                      GitHub
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-8 text-sm text-muted">
            ดูโปรเจกต์อื่นได้ที่{" "}
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer me" className="text-cyan hover:underline">
              GitHub ของ Thanedpol
            </a>
          </p>
        </div>
      </main>
      <Footer social={profile?.social_links} />
    </>
  );
}
