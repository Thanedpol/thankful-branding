"use client";

import { useState } from "react";

const CHANNELS = [
  ["line", "LINE"],
  ["facebook", "Facebook"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["email", "อีเมล"],
] as const;

const field =
  "mt-1.5 w-full rounded-lg border border-line/10 bg-space-light px-3 py-2.5 text-sm text-ink outline-none focus:border-cyan/50";

/** Makes the link to post in each channel, so the report knows where its readers came from. */
export default function ShareLink({ articles, site }: { articles: { title: string; path: string }[]; site: string }) {
  const [path, setPath] = useState(articles[0]?.path ?? "");
  const [copied, setCopied] = useState("");
  const linkFor = (source: string) => `${site}${path}?utm_source=${source}`;

  async function copy(source: string) {
    try {
      await navigator.clipboard.writeText(linkFor(source));
      setCopied(source);
    } catch {
      window.prompt("คัดลอกลิงก์นี้", linkFor(source));
    }
  }

  return (
    <div>
      <label className="block text-xs text-muted">
        บทความ
        <select
          value={path}
          onChange={(e) => {
            setPath(e.target.value);
            setCopied("");
          }}
          className={field}
        >
          {articles.map((a) => (
            <option key={a.path} value={a.path}>
              {a.title}
            </option>
          ))}
        </select>
      </label>
      <ul className="mt-4 divide-y divide-line/[0.06]">
        {CHANNELS.map(([source, name]) => (
          <li key={source} className="flex items-center gap-4 py-2.5">
            <span className="w-20 shrink-0 text-sm">{name}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{linkFor(source)}</span>
            <button
              type="button"
              onClick={() => copy(source)}
              className="w-24 shrink-0 rounded-lg border border-line/10 px-3 py-1.5 text-xs transition-colors hover:border-cyan/40 hover:text-cyan"
            >
              {copied === source ? "คัดลอกแล้ว" : "คัดลอก"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
