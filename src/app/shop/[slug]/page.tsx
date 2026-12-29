import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductView from "@/components/shop/ProductView";
import { isGoogleLoginOn } from "@/lib/google-login";
import { getProductBySlug } from "@/lib/shop-queries";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "ไม่พบสินค้า — Thank Thanedpol" };
  const description =
    p.tagline ?? p.description?.replace(/<[^>]*>/g, "").trim().slice(0, 200) ?? undefined;
  return {
    title: `${p.title} — ร้านค้า | Thank Thanedpol`,
    description,
    alternates: { canonical: `/shop/${slug}` },
    openGraph: {
      title: p.title,
      description,
      type: "website",
      url: `/shop/${slug}`,
      siteName: "Thankful",
      locale: "th_TH",
      images: p.cover_image_url ? [p.cover_image_url] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: p.title,
      description,
      images: p.cover_image_url ? [p.cover_image_url] : undefined,
    },
  };
}

export default async function ShopProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ canceled?: string }>;
}) {
  const [{ slug }, { canceled }] = await Promise.all([params, searchParams]);
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  return (
    <ProductView
      product={product}
      canceled={canceled === "1"}
      googleLogin={await isGoogleLoginOn()}
    />
  );
}
