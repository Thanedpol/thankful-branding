import { NextResponse } from "next/server";
import { verifiedEmail } from "@/lib/account";
import { shopFileName } from "@/lib/shop";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ShopOrder, ShopProduct } from "@/lib/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A buyer fetching a file again from "My books". The emailed link is limited
 * because anyone holding it can use it; here the buyer has proved who they are,
 * so there is no count or expiry. A refund or cancellation still closes it.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const go = (path: string) => NextResponse.redirect(new URL(path, request.url));

  const email = await verifiedEmail();
  if (!email) return go("/login?redirect=/my-books");
  if (!UUID_RE.test(id)) return go("/my-books?error=file");

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("shop_orders")
    .select("product_id, product_kind")
    .eq("id", id)
    .eq("buyer_email", email)
    .in("status", ["paid", "fulfilled"])
    .maybeSingle<Pick<ShopOrder, "product_id" | "product_kind">>();
  if (!order?.product_id || order.product_kind !== "digital") return go("/my-books?error=file");

  const { data: product } = await admin
    .from("shop_products")
    .select("file_path, slug")
    .eq("id", order.product_id)
    .maybeSingle<Pick<ShopProduct, "file_path" | "slug">>();
  if (!product?.file_path) return go("/my-books?error=file");

  const { data: signed, error } = await admin.storage
    .from("shop-files")
    .createSignedUrl(product.file_path, 60, {
      download: shopFileName(product.file_path, product.slug),
    });
  if (error || !signed) {
    console.error("[account/download] signing failed", error);
    return go("/my-books?error=file");
  }
  return NextResponse.redirect(signed.signedUrl);
}
