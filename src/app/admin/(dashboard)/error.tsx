"use client";

import { useEffect } from "react";

/**
 * Shown inside the admin shell (sidebar stays) when a page or a form action
 * throws — most often an expired passcode cookie or a failed database write.
 * Without it the whole admin was replaced by the framework's bare error screen.
 *
 * Production hides the thrown message, so the copy can't tell the two causes
 * apart reliably; it offers both ways out instead.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="glass max-w-xl space-y-4 p-6">
      <p className="eyebrow">// Error</p>
      <h1 className="font-display text-2xl font-bold">ทำรายการไม่สำเร็จ</h1>
      <p className="text-sm leading-relaxed text-muted">
        การบันทึกหรือการโหลดล่าสุดยังไม่สำเร็จ ลองอีกครั้งได้เลย
        <br />
        ถ้าเปิดหน้าแอดมินค้างไว้นาน เซสชันอาจหมดอายุ ให้เข้าสู่ระบบใหม่ก่อน
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn-neon">
          ลองอีกครั้ง
        </button>
        <a href="/admin/login" className="btn-ghost">
          เข้าสู่ระบบใหม่
        </a>
      </div>
      {error.digest && (
        <p className="font-mono text-[11px] text-muted">ref: {error.digest}</p>
      )}
    </div>
  );
}
