import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ProductView from "@/components/shop/ProductView";
import { isAdminAuthed } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ShopProduct } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "ตัวอย่างสินค้า — Admin", robots: { index: false, follow: false } };

/** What a product will look like in the shop, for the admin only. */
export default async function ShopPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthed())) redirect("/admin/login");
  const { id } = await params;
  const { data } = await createAdminClient()
    .from("shop_products")
    .select("*")
    .eq("id", id)
    .maybeSingle<ShopProduct>();
  if (!data) notFound();

  return (
    <>
      <ProductView product={data} preview />
      <div className="fixed inset-x-0 bottom-0 z-[60] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-amber-500/40 bg-space px-4 py-3 text-sm text-amber-300">
        <span>
          {data.status === "published" ? "ตัวอย่างหน้าสินค้า" : "ตัวอย่างฉบับร่าง ลูกค้ายังไม่เห็นหน้านี้"}
        </span>
        <Link href="/admin/shop" className="text-cyan underline underline-offset-4">
          กลับไปหน้าจัดการร้านค้า
        </Link>
      </div>
    </>
  );
}
