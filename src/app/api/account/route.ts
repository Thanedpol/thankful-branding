import { NextResponse } from "next/server";
import { verifiedMember } from "@/lib/account";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };
const DAY = 24 * 60 * 60 * 1000;

/** PDPA right of access: everything kept about this member, as a file. */
export async function GET(request: Request) {
  const member = await verifiedMember();
  if (!member) return NextResponse.redirect(new URL("/login?redirect=/my-books", request.url));

  const { data: orders, error } = await createAdminClient()
    .from("shop_orders")
    .select(
      "order_no, product_title, quantity, amount_total, currency, status, buyer_name, buyer_email, buyer_phone, note, download_count, created_at, paid_at"
    )
    .eq("buyer_email", member.email)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[account] export failed", error);
    return NextResponse.json({ error: "server" }, { status: 500, headers: noStore });
  }

  const { user } = member;
  const body = {
    exported_at: new Date().toISOString(),
    account: {
      email: user.email,
      name: user.user_metadata?.full_name ?? user.user_metadata?.name ?? null,
      picture: user.user_metadata?.avatar_url ?? user.user_metadata?.picture ?? null,
      login_methods: user.app_metadata?.providers ?? [],
      created_at: user.created_at,
      last_login_at: user.last_sign_in_at ?? null,
    },
    // Amounts are in the smallest unit: 39900 = 399.00 baht.
    orders: orders ?? [],
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      ...noStore,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="thankful-my-data.json"',
    },
  });
}

/**
 * PDPA right to erasure: removes the login and its profile, and checkouts that
 * were never paid. Paid orders stay as sales records (tax and accounting law),
 * which the page says before the member confirms.
 */
export async function DELETE() {
  const member = await verifiedMember();
  if (!member) return NextResponse.json({ error: "login" }, { status: 401, headers: noStore });

  const admin = createAdminClient();
  // Recent unpaid ones may still be on Stripe's page; its sessions last a day.
  const { error: orderError } = await admin
    .from("shop_orders")
    .delete()
    .eq("buyer_email", member.email)
    .in("status", ["pending", "cancelled"])
    .lt("created_at", new Date(Date.now() - 2 * DAY).toISOString());
  if (orderError) console.error("[account] unpaid order cleanup failed", orderError);

  const { error } = await admin.auth.admin.deleteUser(member.user.id);
  if (error) {
    console.error("[account] delete failed", error.message);
    return NextResponse.json({ error: "server" }, { status: 500, headers: noStore });
  }
  return NextResponse.json({ ok: true }, { headers: noStore });
}
