import { YT_CHANNEL_URL } from "@/lib/youtube";

/**
 * Public channel numbers read from the channel's About page, so /sponsor
 * stays current without a manual edit. Returns null when the page can't be
 * read or parsed; callers then show the dated snapshot in src/lib/sponsor.ts.
 */
export interface YouTubeChannelStats {
  subscribers: string;
  videos: string;
  views: string;
}

const pretty = (n: string) => (/^\d+$/.test(n.replace(/,/g, "")) ? Number(n.replace(/,/g, "")).toLocaleString("en-US") : n);

export async function getYouTubeChannelStats(): Promise<YouTubeChannelStats | null> {
  try {
    const res = await fetch(`${YT_CHANNEL_URL}/about`, {
      headers: {
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const subs = html.match(/"subscriberCountText":"([\d.,]+[KM]?) subscribers?"/)?.[1];
    const videos = html.match(/"videoCountText":"([\d.,]+[KM]?) videos?"/)?.[1];
    const views = html.match(/"viewCountText":"([\d,]+) views?"/)?.[1];
    if (!subs || !videos || !views) return null;
    return { subscribers: pretty(subs), videos: pretty(videos), views: pretty(views) };
  } catch {
    return null;
  }
}
