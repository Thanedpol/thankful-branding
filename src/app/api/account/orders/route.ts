import { NextResponse } from "next/server";
import { verifiedEmail } from "@/lib/account";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ShopOrder, ShopProduct } from "@/lib/types";

export const dynamic = "force-dynamic";

/** One purchase as the buyer sees it. No tokens, phone numbers or notes. */
export interface MyOrder {
  id: string;
  orderNo: string;
  title: string;
  kind: ShopOrder["product_kind"];
  paidAt: string | null;
  cover: string | null;
  hasFile: boolean;
}

const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET() {
  const email = await verifiedEmail();
  if (!email) return NextResponse.json({ error: "login" }, { status: 401, ...noStore });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("shop_orders")
    .select("id, order_no, product_id, product_title, product_kind, paid_at")
    .eq("buyer_email", email)
    .in("status", ["paid", "fulfilled"])
    .order("paid_at", { ascending: false });
  if (error) {
    console.error("[account/orders] lookup failed", error);
    return NextResponse.json({ error: "server" }, { status: 500, ...noStore });
  }

  const rows = (data ?? []) as Pick<
    ShopOrder,
    "id" | "order_no" | "product_id" | "product_title" | "product_kind" | "paid_at"
  >[];
  const ids = [...new Set(rows.map((r) => r.product_id).filter((x): x is string => !!x))];
  const { data: products } = ids.length
    ? await admin.from("shop_products").select("id, cover_image_url, file_path").in("id", ids)
    : { data: [] };
  const byId = new Map(
    ((products ?? []) as Pick<ShopProduct, "id" | "cover_image_url" | "file_path">[]).map((p) => [
      p.id,
      p,
    ])
  );

  const orders: MyOrder[] = rows.map((r) => {
    const product = byId.get(r.product_id ?? "");
    return {
      id: r.id,
      orderNo: r.order_no,
      title: r.product_title,
      kind: r.product_kind,
      paidAt: r.paid_at,
      cover: product?.cover_image_url ?? null,
      hasFile: r.product_kind === "digital" && !!product?.file_path,
    };
  });
  return NextResponse.json({ email, orders }, noStore);
}
