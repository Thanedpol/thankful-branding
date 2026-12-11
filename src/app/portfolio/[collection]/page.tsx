import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { safeDecode } from "@/lib/slugify";
import CollectionView from "@/components/portfolio/CollectionView";
import JsonLd from "@/components/JsonLd";
import { collectionPageJsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { fetchCollectionStrict } from "@/lib/portfolio-collections";

export const revalidate = 300; // ISR — see /portfolio/insightist/page.tsx
export const maxDuration = 60; // ~4 MB collection fetch on regen — avoid timeouts

export async function generateMetadata({
  params,
}: {
  params: Promise<{ collection: string }>;
}): Promise<Metadata> {
  const { collection } = await params;
  const c = await fetchCollectionStrict(safeDecode(collection));
  if (!c) return { title: "ไม่พบผลงาน — Thank Thanedpol" };
  return {
    title: `${c.title} — Thank Thanedpol`,
    description: c.intro?.replace(/<[^>]*>/g, "").trim() || undefined,
    alternates: { canonical: `/portfolio/${c.slug}` },
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ collection: string }>;
}) {
  const { collection } = await params;
  const c = await fetchCollectionStrict(safeDecode(collection));
  if (!c) notFound();
  return (
    <>
      <JsonLd
        data={[
          collectionPageJsonLd(c),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: c.title, path: `/portfolio/${c.slug}` },
          ]),
        ]}
      />
      <CollectionView c={c} />
    </>
  );
}
