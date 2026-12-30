import { createSign } from "crypto";
import type { SearchReport, SearchRow } from "@/lib/search-insight";
import { SITE_URL } from "@/lib/seo";

/**
 * What people typed into Google before they saw or opened the site, read from
 * Google Search Console with a service account. Set GSC_SERVICE_ACCOUNT to the
 * account's whole JSON key, and add its email as a user of the property. For a
 * property that isn't the site's own address, set GSC_SITE_URL too
 * (for example sc-domain:example.com).
 */
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://searchconsole.googleapis.com/webmasters/v3/sites";
const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");

async function accessToken(email: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: email,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: TOKEN_URL,
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(privateKey, "base64url");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

/** `from` and `to` are dates such as 2026-12-30. Google's own figures run two to three days behind. */
export async function loadSearch(from: string, to: string): Promise<SearchReport> {
  const raw = process.env.GSC_SERVICE_ACCOUNT;
  if (!raw) return { status: "off" };

  let token: string;
  try {
    const key = JSON.parse(raw) as { client_email: string; private_key: string };
    token = await accessToken(key.client_email, key.private_key.replace(/\\n/g, "\n"));
  } catch (e) {
    // The message could quote the key, so only its kind is logged.
    console.error("[search-console] sign-in failed", e instanceof Error ? e.name : "unknown");
    return { status: "error", reason: "key" };
  }

  const site = encodeURIComponent(process.env.GSC_SITE_URL || `${SITE_URL}/`);
  const ask = async (dimensions: string[], rowLimit: number): Promise<SearchRow[]> => {
    const res = await fetch(`${API}/${site}/searchAnalytics/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ startDate: from, endDate: to, dimensions, rowLimit }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const { rows = [] } = (await res.json()) as {
      rows?: { keys?: string[]; clicks: number; impressions: number; position: number }[];
    };
    return rows.map((r) => ({
      label: r.keys?.[0] ?? "",
      clicks: r.clicks,
      impressions: r.impressions,
      position: Math.round(r.position * 10) / 10,
    }));
  };
  try {
    // Google leaves rare queries out of the list for privacy, so the totals are asked for separately.
    const [[total], queries, pages] = await Promise.all([ask([], 1), ask(["query"], 100), ask(["page"], 50)]);
    return { status: "ok", clicks: total?.clicks ?? 0, impressions: total?.impressions ?? 0, queries, pages };
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    console.error("[search-console] query failed", code);
    return { status: "error", reason: code === "403" || code === "404" ? "access" : "google" };
  }
}
