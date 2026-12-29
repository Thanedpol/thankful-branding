import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Reveal from "@/components/Reveal";
import ShopBrowser, { type ShopItem } from "@/components/shop/ShopBrowser";
import { listPublishedProducts } from "@/lib/shop-queries";
import type { ShopProduct } from "@/lib/types";

// ISR like /blog: instant navigation from cache, refreshed at most once a
// minute so newly published products appear promptly.
export const revalidate = 60;

const TITLE = "ร้านค้า — Thank Thanedpol";
const DESCRIPTION =
  "สินค้าดิจิทัลและบริการจาก Thank Thanedpol";
// Own canonical: without it the page inherits the layout's "/" and tells
// search engines it is a copy of the home page.
export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/shop" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/shop", type: "website" },
};

export default async function ShopIndex() {
  const products = await listPublishedProducts();

  return (
    <>
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="section-pad !py-0">
          <Reveal>
            <p className="eyebrow">// Shop</p>
            <h1 className="font-display text-4xl font-bold md:text-5xl text-gradient">
              ร้านค้า
            </h1>
            <p className="mt-4 max-w-2xl text-muted">
              สินค้าดิจิทัลและบริการที่ผมใช้ทำงานจริง ดาวน์โหลดได้ทันทีหลังชำระเงิน
            </p>
          </Reveal>

          <div className="pb-24">
            {products.length === 0 ? (
              <EmptyShop />
            ) : (
              <ShopBrowser items={products.map(toItem)} />
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

/** Trims a product to its card and gathers the words a search can find it by. */
function toItem(p: ShopProduct): ShopItem {
  return {
    id: p.id,
    slug: p.slug,
    kind: p.kind,
    title: p.title,
    tagline: p.tagline,
    cover_image_url: p.cover_image_url,
    badge: p.badge,
    price: p.price,
    compare_at_price: p.compare_at_price,
    currency: p.currency,
    billing: p.billing,
    stock: p.stock,
    external_url: p.external_url,
    createdAt: p.created_at,
    text: [
      p.title,
      p.tagline,
      p.badge,
      ...p.features,
      p.description?.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&"),
      p.kind === "digital" ? "ไฟล์ดิจิทัล" : "บริการ",
      // The other ways people type "e-book".
      /e-?book/i.test(`${p.title} ${p.tagline ?? ""}`) ? "ebook e-book อีบุ๊ก อีบุ๊ค หนังสือ" : "",
    ]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .normalize("NFC")
      .toLowerCase(),
  };
}

function EmptyShop() {
  return (
    <div className="glass mt-10 p-12 text-center">
      <h2 className="font-display text-xl font-bold">ยังไม่มีสินค้าในร้าน</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        กำลังเตรียมของดีอยู่ แวะกลับมาดูใหม่อีกครั้งเร็ว ๆ นี้
      </p>
    </div>
  );
}
