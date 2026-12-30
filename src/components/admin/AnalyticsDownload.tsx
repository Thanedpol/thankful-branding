"use client";

import { useEffect, useRef, useState } from "react";

const FILES = [
  { format: "xlsx", note: "ครบทุกตาราง" },
  { format: "csv", note: "ข้อมูลละเอียด" },
  { format: "pdf", note: "รายงานสรุป" },
];

/** Download button: pointing at it opens the list of file types; a tap or the keyboard works too. */
export default function AnalyticsDownload({ query }: { query: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div
      ref={box}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        // A mouse already opened it by pointing, so a click must not close it again.
        onClick={(e) => setOpen((o) => ((e.nativeEvent as PointerEvent).pointerType === "mouse" ? true : !o))}
        className={`flex items-center gap-2.5 rounded-lg border px-4 py-2 text-sm transition-colors ${
          open ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line/10 text-ink"
        }`}
      >
        ดาวน์โหลด
        <svg
          width="10"
          height="8"
          viewBox="0 0 10 8"
          fill="currentColor"
          aria-hidden
          className={open ? "motion-safe:animate-bounce" : ""}
        >
          <path d="M0 0h10L5 8z" />
        </svg>
      </button>
      {open && (
        // The padding keeps the pointer inside while it moves from the button to the list.
        <div className="absolute right-0 top-full z-20 pt-2">
          <ul className="w-56 overflow-hidden rounded-lg border border-line/10 bg-space-light shadow-xl">
            {FILES.map((f) => (
              <li key={f.format}>
                <a
                  href={`/admin/analytics/export?format=${f.format}&${query}`}
                  download
                  onClick={() => setOpen(false)}
                  className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-cyan/10 hover:text-cyan"
                >
                  ไฟล์ .{f.format}
                  <span className="text-xs text-muted">{f.note}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
