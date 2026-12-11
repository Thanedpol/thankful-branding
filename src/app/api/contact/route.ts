import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendContactNotification } from "@/lib/email";
import { isSupabaseConfigured } from "@/lib/demo-data";
import { clientIp, rateLimited } from "@/lib/rate-limit";

// Every accepted message sends an email, so an unthrottled endpoint could fill
// the inbox and burn the Resend quota. Limits, loosest last:
const PER_IP = { limit: 3, windowMs: 10 * 60 * 1000 }; // per instance (see rate-limit.ts)
const PER_EMAIL_PER_HOUR = 3; // checked in the database — holds across instances
const SITE_WIDE_PER_10_MIN = 20; // hard ceiling for a distributed flood
const MAX = { name: 120, email: 200, subject: 200, body: 5000 };

function tooMany() {
  return NextResponse.json(
    { error: "ส่งข้อความถี่เกินไป — กรุณารอสักครู่แล้วลองใหม่" },
    { status: 429 }
  );
}

export async function POST(request: Request) {
  // Demo mode (no backend) — accept the submission but don't persist/email.
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, demo: true });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const sender_name = String(payload.sender_name ?? "").trim();
  const sender_email = String(payload.sender_email ?? "").trim();
  const subject = String(payload.subject ?? "").trim();
  const body = String(payload.body ?? "").trim();

  // Honeypot: a field hidden from people. Bots fill every input; answer "ok" so
  // they have no signal to adapt to, and store/send nothing.
  if (String(payload.website ?? "").trim()) {
    return NextResponse.json({ ok: true });
  }

  if (!sender_name || !sender_email || !body) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender_email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }
  if (
    sender_name.length > MAX.name ||
    sender_email.length > MAX.email ||
    subject.length > MAX.subject ||
    body.length > MAX.body
  ) {
    return NextResponse.json({ error: "ข้อความยาวเกินไป" }, { status: 413 });
  }

  if (rateLimited(`contact:${clientIp(request)}`, PER_IP.limit, PER_IP.windowMs)) {
    return tooMany();
  }

  const admin = createAdminClient();

  // Database-backed caps (no new table: counts the messages already stored).
  const now = Date.now();
  const [byEmail, siteWide] = await Promise.all([
    admin
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("sender_email", sender_email)
      .gte("received_at", new Date(now - 60 * 60 * 1000).toISOString()),
    admin
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .gte("received_at", new Date(now - 10 * 60 * 1000).toISOString()),
  ]);
  if (
    (byEmail.count ?? 0) >= PER_EMAIL_PER_HOUR ||
    (siteWide.count ?? 0) >= SITE_WIDE_PER_10_MIN
  ) {
    return tooMany();
  }

  // 1. Persist to the Messages table.
  const { error } = await admin.from("contact_messages").insert({
    sender_name,
    sender_email,
    subject: subject || null,
    body,
  });
  if (error) {
    console.error("[contact] insert failed", error);
    return NextResponse.json({ error: "Could not save message" }, { status: 500 });
  }

  // 2. Notify the admin by email (best-effort — never blocks the response).
  try {
    await sendContactNotification({ senderName: sender_name, senderEmail: sender_email, subject, body });
  } catch (e) {
    console.error("[contact] email notification failed", e);
  }

  return NextResponse.json({ ok: true });
}
