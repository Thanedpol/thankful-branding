"use client";

import { useT } from "@/components/providers/AppProvider";
import { YT_SUBSCRIBE_URL } from "@/lib/youtube";

/**
 * Follow / like buttons for every platform, with the platforms' own logos
 * (public/social). Used on the home page ("ช่องทางติดตาม") and on /sponsor
 * ("สนับสนุนช่องแบบรายบุคคล"), so both always list the same accounts.
 */
const FOLLOW = [
  { name: "YouTube", handle: "@Thankful2026", url: YT_SUBSCRIBE_URL, action: "follow.subscribe", logo: "/social/youtube.png" },
  { name: "Facebook", handle: "facebook.com/Thankhuge2016", url: "https://www.facebook.com/Thankhuge2016", action: "follow.like", logo: "/social/facebook.png" },
  { name: "Facebook", handle: "Thank Thanedpol", url: "https://www.facebook.com/Lastmemever", action: "follow.subscribe", logo: "/social/facebook.png" },
  { name: "TikTok", handle: "@thankful63", url: "https://www.tiktok.com/@thankful63", action: "follow.subscribe", logo: "/social/tiktok.png" },
  { name: "Instagram", handle: "@newerathank", url: "https://www.instagram.com/newerathank/", action: "follow.subscribe", logo: "/social/instagram.png" },
];

export default function FollowLinks({ className = "", columns = "sm:grid-cols-2" }: { className?: string; columns?: string }) {
  const t = useT();
  return (
    <ul className={`grid gap-3 ${columns} ${className}`}>
      {FOLLOW.map((f) => (
        <li key={f.url}>
          <a
            href={f.url}
            target="_blank"
            rel="noopener noreferrer me"
            className="group flex items-center gap-3 rounded-xl border border-line/15 p-4 transition-colors hover:border-cyan/50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.logo} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-contain" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink group-hover:text-cyan">{f.name}</span>
              <span className="block truncate text-xs text-muted">{f.handle}</span>
            </span>
            <span className="shrink-0 text-sm text-cyan">
              {t(f.action)} ↗<span className="sr-only"> {t("follow.newtab")}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
