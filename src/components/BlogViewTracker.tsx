"use client";

import { useEffect } from "react";
import { MAX_SECONDS, targetOf, type Target } from "@/lib/reading";

interface Visit {
  key: string;
  percent: number;
  seconds: number;
  targets: Target[];
}

/** Survives an immediate navigation away, which an ordinary request may not. */
function send(path: string, data: object) {
  const body = JSON.stringify(data);
  try {
    if (navigator.sendBeacon?.(path, new Blob([body], { type: "application/json" }))) return;
  } catch {
    // fall through to fetch
  }
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}

function sourceOf(): string {
  // A shared link can name its source: ?utm_source=line. That says more than the linking site.
  const named = new URLSearchParams(window.location.search).get("utm_source") ?? "";
  if (/^[a-z0-9._-]{1,40}$/i.test(named)) return named.toLowerCase();
  try {
    const host = document.referrer ? new URL(document.referrer).host : "";
    return host === window.location.host ? "" : host; // moving between our own pages
  } catch {
    return "";
  }
}

/** randomUUID is missing from older phones, whose readers should count too. */
function newKey(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

const IDLE_MS = 60_000;

/**
 * Counts one view per browser session per post, then measures the visit: how far
 * down the article was read, for how long, and what was pressed next. The random
 * key ties those to the one view; it lives in sessionStorage, so it is gone when
 * the tab closes and never links two visits. Renders nothing.
 */
export default function BlogViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    if (!slug) return;
    const store = `bv:${slug}`;
    let visit: Visit | null = null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(store) ?? "null");
      if (saved === 1) return; // counted by an earlier version of this page, without a key
      visit = saved;
    } catch {
      // Private mode / storage disabled — still record, just without the guard.
    }
    const save = () => {
      try {
        sessionStorage.setItem(store, JSON.stringify(visit));
      } catch {}
    };
    if (!visit) {
      visit = { key: newKey(), percent: 0, seconds: 0, targets: [] };
      save();
      send("/api/blog-view", { slug, key: visit.key, referrer: sourceOf() });
    }
    const v = visit;

    // ── How far and how long
    let changed = false;
    const measure = () => {
      const box = document.querySelector("article .prose-cyber")?.getBoundingClientRect();
      if (!box?.height) return;
      const seen = Math.round(((window.innerHeight - box.top) / box.height) * 100);
      const percent = Math.min(100, Math.max(0, seen));
      if (percent > v.percent) {
        v.percent = percent;
        changed = true;
      }
    };
    let active = Date.now();
    const onActivity = () => (active = Date.now());
    const onScroll = () => {
      onActivity();
      measure();
    };
    const watching = () => document.activeElement instanceof HTMLIFrameElement;
    const clock = window.setInterval(() => {
      if (document.hidden || v.seconds >= MAX_SECONDS) return;
      if (Date.now() - active > IDLE_MS && !watching()) return;
      v.seconds++;
      changed = true;
      if (v.seconds === 1) measure(); // what fits on the screen without scrolling
    }, 1000);
    const report = () => {
      if (!changed) return;
      changed = false;
      save();
      send("/api/blog-read", { key: v.key, percent: v.percent, seconds: v.seconds });
    };
    const onHide = () => document.hidden && report();

    // ── What next
    const went = (target: Target | null) => {
      if (!target || v.targets.includes(target)) return;
      v.targets.push(target);
      save();
      send("/api/blog-read", { key: v.key, percent: v.percent, seconds: v.seconds, target });
    };
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (link && e.button !== 2) went(targetOf((link as HTMLAnchorElement).href, window.location.href));
    };
    // A press inside a YouTube frame is invisible from here, but it takes the focus.
    const onBlur = () => {
      const frame = document.activeElement;
      if (frame instanceof HTMLIFrameElement && /youtube/.test(frame.src)) went("video");
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onActivity, { passive: true });
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", report);
    document.addEventListener("visibilitychange", onHide);
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      window.clearInterval(clock);
      report();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onActivity);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", report);
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, [slug]);

  return null;
}
