import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_SECONDS,
  createAdminToken,
  passcodeMatches,
} from "@/lib/admin-session";
import { clearRateLimit, clientIp, rateLimited } from "@/lib/rate-limit";

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(request: Request) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected) {
    return NextResponse.json(
      { error: "ADMIN_PASSCODE is not set on the server." },
      { status: 500 }
    );
  }

  // Brute-force brake: a few tries per IP, then a 15-minute wait.
  const key = `admin-login:${clientIp(request)}`;
  if (rateLimited(key, MAX_FAILURES, WINDOW_MS)) {
    return NextResponse.json(
      { error: "ลองผิดหลายครั้งเกินไป — กรุณารอ 15 นาทีแล้วลองใหม่" },
      { status: 429 }
    );
  }

  let passcode = "";
  try {
    passcode = String((await request.json()).passcode ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!(await passcodeMatches(passcode, expected))) {
    // A short pause makes each guess cost more, on top of the per-IP limit.
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json({ error: "Incorrect passcode." }, { status: 401 });
  }

  clearRateLimit(key);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, await createAdminToken(expected), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  });
  return res;
}
