"use client";

import { useRef, useState } from "react";
import { shopFileLink } from "@/app/admin/shop-actions";
import { shopFileName } from "@/lib/shop";
import { uploadDirectResult, MAX_UPLOAD_BYTES, tooLargeMessage } from "@/lib/upload-direct";

/**
 * Picker for a file that must NOT be publicly reachable — the deliverable a
 * buyer gets after paying. It submits the storage object PATH, not a URL:
 * the bucket has no public read policy, so the only way to the bytes is a
 * short-lived signed URL minted server-side once an order is verified.
 *
 * Uploads go straight to Supabase (signed token from /api/admin-upload-url),
 * so an ebook or a zip isn't capped by Vercel's ~4.5 MB request-body limit.
 */
export default function PrivateFileUpload({
  name,
  defaultValue = "",
  label,
  accept,
  hint,
  bucket,
  onBusy,
}: {
  name: string;
  defaultValue?: string;
  label: string;
  accept?: string;
  hint?: string;
  bucket: string;
  /** Told when an upload starts and ends, so the form can wait for it. */
  onBusy?: (busy: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(defaultValue);
  /** The name on the admin's own computer, kept while this form is open. */
  const [picked, setPicked] = useState<string | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    setErr(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setErr(tooLargeMessage(file.size, "file"));
      return;
    }

    setPct(0);
    onBusy?.(true);
    try {
      const { path: uploaded } = await uploadDirectResult(file, bucket, setPct);
      setPath(uploaded);
      setPicked(file.name);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ");
    } finally {
      setPct(null);
      onBusy?.(false);
    }
  }

  async function openFile() {
    setErr(null);
    // Opened before the request: a window opened after an await is blocked.
    const tab = window.open("", "_blank");
    const res = await shopFileLink(path).catch(() => ({ url: undefined, error: "เปิดไฟล์ไม่สำเร็จ" }));
    if (res.url && tab) tab.location.href = res.url;
    else {
      tab?.close();
      setErr(res.error ?? "เบราว์เซอร์บล็อกหน้าต่างใหม่ อนุญาตป๊อปอัปแล้วลองอีกครั้ง");
    }
  }

  const busy = pct !== null;

  return (
    <div>
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <input type="hidden" name={name} value={path} />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line/10 bg-surface/[0.03] px-3 py-2.5">
        <p className={`min-w-0 flex-1 basis-40 truncate text-sm ${path ? "text-ink" : "text-muted"}`}>
          {busy
            ? `กำลังอัปโหลด ${pct}%`
            : path
              ? picked ?? shopFileName(path, "ไฟล์สินค้า")
              : "ยังไม่ได้เลือกไฟล์"}
        </p>
        {path && !busy && (
          <>
            <button type="button" onClick={openFile} className="text-xs text-cyan hover:underline">
              เปิดดูไฟล์
            </button>
            <button
              type="button"
              onClick={() => {
                setPath("");
                setPicked(null);
              }}
              className="text-xs text-red-400 hover:underline"
            >
              เอาออก
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="btn-ghost shrink-0 whitespace-nowrap !px-4 !py-2 text-xs disabled:opacity-50"
        >
          {path ? "เปลี่ยนไฟล์" : "เลือกไฟล์"}
        </button>
      </div>

      <input ref={fileRef} type="file" accept={accept} onChange={onFile} className="hidden" />

      {busy && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface/10">
          <div className="h-full bg-cyan transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      )}
      {err ? (
        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-red-400">{err}</p>
      ) : (
        hint && <p className="mt-1.5 text-xs leading-relaxed text-muted">{hint}</p>
      )}
    </div>
  );
}
