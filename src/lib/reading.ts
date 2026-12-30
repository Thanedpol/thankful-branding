/** Shared by the page that measures reading, the API that stores it and the report. */

/** Where a reader goes from an article. The keys are stored; the labels are shown in Admin. */
export const TARGETS = {
  video: "กดเล่นคลิปในบทความ",
  youtube: "ไป YouTube",
  shop: "ไปร้านค้า",
  hire: "ไปหน้ารับงาน",
  article: "อ่านบทความอื่น",
  social: "ไปโซเชียลอื่น",
  site: "ไปหน้าอื่นในเว็บ",
  external: "เปิดเว็บอื่น เช่น แหล่งข้อมูล",
} as const;
export type Target = keyof typeof TARGETS;

export function targetOf(href: string, here: string): Target | null {
  let url: URL;
  try {
    url = new URL(href, here);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const page = new URL(here);
  if (url.origin !== page.origin) {
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname)) return "youtube";
    if (/(^|\.)gumroad\.com$/.test(url.hostname)) return "shop";
    if (/(^|\.)(facebook|tiktok|instagram|linkedin|x|twitter|line)\.(com|me)$/.test(url.hostname)) return "social";
    return "external";
  }
  if (url.pathname === page.pathname) return null; // a jump within the article
  if (/^\/shop(\/|$)/.test(url.pathname)) return "shop";
  if (/^\/(sponsor|work)(\/|$)/.test(url.pathname)) return "hire";
  if (/^\/(ai|data-and-marketing)\/./.test(url.pathname)) return "article";
  return "site";
}

/** Scrolled past this share of the article counts as having read it to the end. */
export const FINISHED = 90;
/** Longest reading time kept, so a page left open can't distort the average. */
export const MAX_SECONDS = 1800;

/** Search crawlers and automated browsers run the page's script too; they aren't readers. */
export const isAutomated = (ua: string) => /bot\b|crawl|spider|headless|lighthouse|preview/i.test(ua);

export type Device = "mobile" | "tablet" | "desktop";
export const DEVICES: Record<Device, string> = { mobile: "มือถือ", tablet: "แท็บเล็ต", desktop: "คอมพิวเตอร์" };

/** An iPad says it is a Mac by default, so some tablets count as computers. */
export function deviceOf(ua: string): Device {
  if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) return "tablet";
  return /mobi|iphone|android/i.test(ua) ? "mobile" : "desktop";
}

/** Apps open links in their own browser and often hide the source, but name themselves here. */
export function appOf(ua: string): string {
  if (/\bLine\//i.test(ua)) return "line";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return "facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
  return "";
}
