/**
 * Signed admin session tokens. Edge-safe (Web Crypto only, no next/headers), so
 * middleware and route handlers share one implementation.
 *
 * The cookie used to hold the raw ADMIN_PASSCODE: anyone who saw the cookie
 * (a shared machine, a browser extension, a logged header) learnt the passcode,
 * and a session could never expire server-side. Now the cookie is
 * `v1.<expiry>.<HMAC-SHA256(passcode, expiry)>`: it proves the passcode was
 * entered without containing it, carries its own expiry, and every session
 * ends the moment the passcode is changed. No extra secret or env var needed.
 */

export const ADMIN_COOKIE = "admin_session";
export const ADMIN_SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(passcode: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(passcode),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(`admin-session|${payload}`)));
}

/** Compare without leaking where the first difference is. */
function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Constant-time passcode check: both sides are hashed first, so neither the
 *  content nor the length of the real passcode shows up in the timing. */
export async function passcodeMatches(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return sameString(b64url(a), b64url(b));
}

export async function createAdminToken(passcode: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ADMIN_SESSION_SECONDS;
  return `v1.${exp}.${await sign(passcode, `v1.${exp}`)}`;
}

export async function verifyAdminToken(
  token: string | undefined,
  passcode: string | undefined
): Promise<boolean> {
  if (!token || !passcode) return false;
  const [v, expStr, sig] = token.split(".");
  if (v !== "v1" || !expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  return sameString(sig, await sign(passcode, `v1.${expStr}`));
}
