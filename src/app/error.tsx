"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Catches a crash anywhere below the root layout, so a visitor keeps the
 * navbar and gets a way back instead of the framework's bare error screen.
 */
export default function Error({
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
    <main className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-sm uppercase tracking-[0.3em] text-cyan">signal lost</p>
      <h1 className="mt-2 font-display text-4xl font-bold md:text-5xl">หน้านี้โหลดไม่สำเร็จ</h1>
      <p className="mt-4 max-w-md text-muted">
        มีบางอย่างผิดพลาดระหว่างโหลด ลองใหม่อีกครั้ง หรือกลับไปหน้าแรก
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn-neon">
          ลองอีกครั้ง
        </button>
        <Link href="/" className="btn-ghost">
          ← กลับหน้าแรก
        </Link>
      </div>
      {error.digest && (
        <p className="mt-6 font-mono text-[11px] text-muted">ref: {error.digest}</p>
      )}
    </main>
  );
}
