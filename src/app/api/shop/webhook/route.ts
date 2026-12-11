import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, isStripeConfigured, siteOrigin, stripeWebhookSecret } from "@/lib/stripe";
import { DOWNLOAD_WINDOW_DAYS, newOrderNo } from "@/lib/shop";
import { sendPurchaseEmail } from "@/lib/shop-email";
import type { ShopOrder, ShopProduct } from "@/lib/types";

// Signature verification needs the untouched raw body, which the Edge runtime
// does not guarantee.
export const runtime = "nodejs";

type Admin = ReturnType<typeof createAdminClient>;

export async function POST(request: Request) {
  const secret = stripeWebhookSecret();
  if (!secret || !isStripeConfigured()) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 401 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 401 });
  }

  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(raw, signature, secret);
  } catch (e) {
    console.error("[shop/webhook] signature verification failed", e);
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const admin = createAdminClient();

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      await handleCheckout(admin, event.data.object);
    } else if (event.type === "invoice.paid") {
      await handleRenewal(admin, event.data.object);
    }
  } catch (e) {
    console.error(`[shop/webhook] handling ${event.type} failed`, e);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

async function handleCheckout(admin: Admin, session: Stripe.Checkout.Session) {
  // Delayed methods (PromptPay, bank transfer) complete the session before the
  // money lands; those orders stay pending until async_payment_succeeded.
  if (session.payment_status === "unpaid") return;

  const orderId = session.metadata?.order_id ?? session.client_reference_id ?? null;

  // Every DB error below is rethrown so the route answers 500 and Stripe
  // retries. Swallowing one would 200 a payment we never recorded.
  const lookup = await admin
    .from("shop_orders")
    .select("*")
    .eq("stripe_session_id", session.id)
    .maybeSingle<ShopOrder>();
  if (lookup.error) throw lookup.error;
  let order = lookup.data;

  // The session id is written just after the session is created, so a very
  // fast webhook can beat that update — fall back to the id we put in metadata.
  if (!order && orderId) {
    const fallback = await admin
      .from("shop_orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle<ShopOrder>();
    if (fallback.error) throw fallback.error;
    order = fallback.data;
  }

  if (!order) {
    console.error("[shop/webhook] no order for session", session.id);
    return;
  }
  // "cancelled" still accepts a payment: the admin may cancel a stale pending
  // order while the buyer's PromptPay / bank payment is still on its way.
  // Returning here used to take the money with no order, no file and no email.
  if (order.status !== "pending" && order.status !== "cancelled") return; // already handled — Stripe retried
  const wasCancelled = order.status === "cancelled";

  const isDigital = order.product_kind === "digital";
  const token = isDigital ? crypto.randomUUID() : null;
  const expires = isDigital
    ? new Date(Date.now() + DOWNLOAD_WINDOW_DAYS * 86_400_000).toISOString()
    : null;

  // Filtering on the status read above is what makes this idempotent: a
  // concurrent retry updates zero rows and never mints a second download token.
  const { data: updated, error: payError } = await admin
    .from("shop_orders")
    .update({
      ...(wasCancelled
        ? {
            admin_note: flagNote(
              order.admin_note,
              "ลูกค้าชำระเงินหลังจากออเดอร์ถูกยกเลิก — ระบบบันทึกเป็นชำระแล้วและส่งของให้อัตโนมัติ ตรวจสอบว่าจะส่งมอบต่อหรือคืนเงิน"
            ),
          }
        : {}),
      status: "paid",
      paid_at: new Date().toISOString(),
      stripe_session_id: session.id,
      stripe_payment_intent: idOf(session.payment_intent),
      stripe_subscription_id: idOf(session.subscription),
      download_token: token,
      download_expires_at: expires,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .eq("status", order.status)
    .select("*")
    .maybeSingle<ShopOrder>();

  if (payError) throw payError;
  if (!updated) return;
  if (wasCancelled)
    console.warn("[shop/webhook] payment arrived for cancelled order", updated.order_no);

  const { product, oversold } = await bumpProductCounters(
    admin,
    updated.product_id,
    updated.quantity
  );
  if (oversold) {
    // Two buyers paid for the last unit(s). The money is taken either way, so
    // record it and make sure the admin sees it rather than failing silently.
    console.warn("[shop/webhook] oversold", updated.order_no);
    await admin
      .from("shop_orders")
      .update({
        admin_note: flagNote(
          updated.admin_note,
          "สต็อกไม่พอตอนชำระเงิน (มีผู้ซื้อหลายคนจ่ายพร้อมกัน) — ติดต่อลูกค้าเพื่อส่งมอบหรือคืนเงิน"
        ),
      })
      .eq("id", updated.id);
  }
  await notify(updated, product);
}

/** Prepend a ⚠ line to the admin note, keeping whatever was written before. */
function flagNote(existing: string | null | undefined, msg: string): string {
  return existing ? `⚠ ${msg}\n${existing}` : `⚠ ${msg}`;
}

/** Subscription renewals arrive as their own invoice — record them as fresh
 *  orders so revenue keeps adding up after the first cycle. */
async function handleRenewal(admin: Admin, invoice: Stripe.Invoice) {
  if (invoice.billing_reason !== "subscription_cycle") return; // first cycle = checkout.session.completed

  const subscriptionId = subscriptionIdOf(invoice);
  if (!subscriptionId) return;

  const { data: existing, error: existingError } = await admin
    .from("shop_orders")
    .select("id")
    .eq("stripe_payment_intent", invoice.id)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing) return; // Stripe retried

  const { data: original, error: originalError } = await admin
    .from("shop_orders")
    .select("*")
    .eq("stripe_subscription_id", subscriptionId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<ShopOrder>();
  if (originalError) throw originalError;
  if (!original) return;

  const { data: renewal, error: renewalError } = await admin
    .from("shop_orders")
    .insert({
      order_no: newOrderNo(),
      product_id: original.product_id,
      product_title: original.product_title,
      product_kind: original.product_kind,
      unit_price: original.unit_price,
      quantity: original.quantity,
      amount_total: invoice.amount_paid || original.amount_total,
      currency: original.currency,
      buyer_name: original.buyer_name,
      buyer_email: original.buyer_email,
      buyer_phone: original.buyer_phone,
      note: original.note,
      status: "paid",
      stripe_subscription_id: subscriptionId,
      stripe_payment_intent: invoice.id,
      paid_at: new Date().toISOString(),
    })
    .select("*")
    .maybeSingle<ShopOrder>();

  if (renewalError) throw renewalError;
  if (renewal) await notify(renewal, await loadProduct(admin, renewal.product_id));
}

/** Stripe moved the subscription pointer under `parent` in API 2025-03-31. A
 *  webhook endpoint still pinned to an older version sends the flat field, and
 *  reading only the new one would drop every renewal without a trace. */
function subscriptionIdOf(invoice: Stripe.Invoice): string | null {
  const legacy = (invoice as unknown as LegacyInvoice).subscription;
  return idOf(invoice.parent?.subscription_details?.subscription ?? legacy ?? null);
}

interface LegacyInvoice {
  subscription?: string | { id: string } | null;
}

/**
 * Add the sale to sold_count and take it off stock without losing a
 * concurrent sale. A plain read-then-write let two simultaneous payments both
 * read stock=5 and both write 4. Each write is now conditional on sold_count
 * still being the value just read (compare-and-swap); if another sale got in
 * first, re-read and try again. No SQL function or migration needed.
 */
async function bumpProductCounters(
  admin: Admin,
  productId: string | null,
  quantity: number
): Promise<{ product: ShopProduct | null; oversold: boolean }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const product = await loadProduct(admin, productId);
    if (!product) return { product: null, oversold: false };

    const oversold = product.stock !== null && product.stock < quantity;
    const { data, error } = await admin
      .from("shop_products")
      .update({
        sold_count: product.sold_count + quantity,
        ...(product.stock !== null ? { stock: Math.max(0, product.stock - quantity) } : {}),
      })
      .eq("id", product.id)
      .eq("sold_count", product.sold_count)
      .select("id");
    if (error) {
      // The payment is already recorded; a counter failure must not make
      // Stripe retry the whole event, so log it for the admin instead.
      console.error("[shop/webhook] counter update failed", error);
      return { product, oversold };
    }
    if (data && data.length > 0) return { product, oversold };
  }
  console.error("[shop/webhook] counter update kept colliding", productId);
  return { product: await loadProduct(admin, productId), oversold: false };
}

async function loadProduct(admin: Admin, productId: string | null) {
  if (!productId) return null;
  const { data } = await admin
    .from("shop_products")
    .select("*")
    .eq("id", productId)
    .maybeSingle<ShopProduct>();
  return data;
}

/** Best-effort: a bounced receipt must never make Stripe retry the event. */
async function notify(order: ShopOrder, product: ShopProduct | null) {
  try {
    await sendPurchaseEmail({
      order,
      product,
      downloadUrl: order.download_token
        ? `${siteOrigin()}/api/shop/download/${order.download_token}`
        : null,
    });
  } catch (e) {
    console.error("[shop/webhook] purchase email failed", e);
  }
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}
