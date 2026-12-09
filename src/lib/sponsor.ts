/**
 * Numbers shown on the sponsor / media kit page (/sponsor).
 * Every figure is a dated snapshot — update the value and its `asOf` date
 * together when you refresh them (YouTube Studio export, profile pages).
 */

export interface Stat {
  value: string;
  label: string;
  note: string;
}

/**
 * TikTok and Instagram block automated reads, so these two are dated
 * snapshots read from the public profiles by hand.
 */
export const SOCIAL_SNAPSHOT: Stat[] = [
  { value: "1,102", label: "ผู้ติดตาม TikTok", note: "@thankful63 · ณ 9 ธ.ค. 2569" },
  { value: "335", label: "ผู้ติดตาม Instagram", note: "@newerathank · ณ 9 ธ.ค. 2569" },
];

/**
 * YouTube numbers are read live from the channel page (src/lib/youtube-stats.ts).
 * These are only shown if that read fails.
 */
export const YT_SNAPSHOT = { subscribers: "150", videos: "390", views: "34,126", asOf: "9 ธ.ค. 2569" };

/** From the YouTube Studio content export, 1 Aug – 15 Nov 2026 (needs a new export to refresh). */
export const YT_PERIOD = "1 ส.ค. – 15 พ.ย. 2569";
export const YOUTUBE_STUDIO: Stat[] = [
  { value: "147,920", label: "ครั้งที่หน้าปกถูกแสดง", note: "Impressions" },
  { value: "158.6", label: "ชั่วโมงที่คนดู", note: "Watch time" },
  { value: "88%", label: "คนดูต่อสูงสุดของ Shorts", note: "Stayed to watch" },
];

/** Events summarised on the channel — shown on /sponsor as "งาน Event ที่เคยสรุป". */
export const EVENTS_COVERED = [
  "Krungsri Tech Day 2026",
  "Spotlight Day 2026",
  "Marketing Conference 2026",
  "CP Innovation Exposition 2026",
  "Axons UXUI Day 2026",
  "Qwenwork: Out of Office",
];
