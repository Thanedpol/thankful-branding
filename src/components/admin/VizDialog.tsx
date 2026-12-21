"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  VIZ_MAX,
  decodeCode,
  detectKind,
  encodeCode,
  parseTable,
  runViz,
  tableToText,
  unfence,
} from "@/lib/viz";
import type { VizAttrs } from "./viz-extension";

const field =
  "w-full rounded-lg border border-line/15 bg-surface/[0.04] px-3 py-2 text-sm text-ink placeholder:text-ink/40 outline-none focus:border-cyan/60";

const EXAMPLES: { name: string; code: string }[] = [
  {
    name: "กราฟแท่ง",
    code: `<div style="position:relative;height:360px"><canvas id="c"></canvas></div>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.6.3/dist/chart.umd.min.js"></script>
<script>
Chart.defaults.font.family = "Anuphan, sans-serif";
new Chart(document.getElementById("c"), {
  type: "bar", // เปลี่ยนเป็น line, pie, doughnut หรือ radar ได้
  data: {
    labels: ["ปี 2567", "ปี 2568", "ปี 2569"],
    datasets: [{ label: "จำนวน", data: [120, 150, 135], backgroundColor: "#0080a8", borderRadius: 4, maxBarThickness: 48 }]
  },
  options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
});
</script>`,
  },
  {
    name: "Flowchart",
    code: `flowchart TD
  A[เก็บข้อมูล] --> B[ตรวจความถูกต้อง]
  B --> C{ข้อมูลครบไหม}
  C -->|ครบ| D[วิเคราะห์]
  C -->|ไม่ครบ| A
  D --> E[นำไปตัดสินใจ]`,
  },
  {
    name: "Timeline",
    code: `timeline
  2567 : เริ่มโครงการ
  2568 : ทดลองใช้
  2569 : เปิดใช้จริง`,
  },
];

export default function VizDialog({
  initial,
  initialCode = "",
  onSave,
  onImportText,
  onClose,
}: {
  /** The chart being edited, or null for a new one. */
  initial: VizAttrs | null;
  /** Code already pasted or dropped into the article. */
  initialCode?: string;
  onSave: (attrs: VizAttrs) => void;
  /** Offered when the code came from a dropped page: bring in its text instead. */
  onImportText?: () => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState(() => (initial ? decodeCode(initial.code) : initialCode));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [table, setTable] = useState(() => tableToText(initial?.rows ?? []));
  const [source, setSource] = useState(initial?.source ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [height, setHeight] = useState(initial?.height ? String(initial.height) : "");
  const [runError, setRunError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const run = useRef<ReturnType<typeof runViz> | null>(null);
  // Fill the table from the chart by itself, until the writer touches it.
  const tableTouched = useRef(!!initial);
  const asked = useRef(false); // the writer pressed the button

  const trimmed = code.trim();
  const kind = trimmed ? detectKind(code) : null;
  const tooLong = code.length > VIZ_MAX;
  const px = Math.min(3000, Math.max(0, Math.round(Number(height)) || 0)) || null;

  useEffect(() => {
    setRunError(null);
    if (!kind || tooLong) {
      run.current?.stop();
      run.current = null;
      return;
    }
    const timer = setTimeout(() => {
      if (!preview.current) return;
      run.current?.stop();
      const r = runViz(
        preview.current,
        { kind, code, height: px },
        {
          onError: setRunError,
          // Charts and diagrams finish drawing a little after the page loads.
          onReady: () => setTimeout(() => !tableTouched.current && r.askRows(), 1600),
          onRows: (rows) => {
            if (rows?.length) {
              if (asked.current || !tableTouched.current) setTable(tableToText(rows));
              setNote(`ดึงข้อมูลจากกราฟมาแล้ว ${rows.length - 1} แถว ตรวจให้ตรงก่อนบันทึก`);
            } else if (asked.current) {
              setNote("กราฟนี้ดึงตัวเลขอัตโนมัติไม่ได้ วางตารางจาก Excel หรือพิมพ์เองได้เลย");
            }
            asked.current = false;
          },
        }
      );
      run.current = r;
    }, 500);
    return () => clearTimeout(timer);
  }, [code, kind, px, tooLong]);
  useEffect(() => () => run.current?.stop(), []);

  async function loadFile(file: File | undefined) {
    if (!file) return;
    if (file.size > VIZ_MAX * 3) {
      setFormError(`ไฟล์ใหญ่เกินไป รับได้ไม่เกิน ${VIZ_MAX.toLocaleString()} ตัวอักษร`);
      return;
    }
    setFormError(null);
    setCode(await file.text());
  }

  function save() {
    if (!trimmed) return setFormError("ยังไม่ได้วางโค้ด");
    if (tooLong) return setFormError(`โค้ดยาวเกินไป รับได้ไม่เกิน ${VIZ_MAX.toLocaleString()} ตัวอักษร`);
    if (!kind) return setFormError("เบราว์เซอร์แสดงโค้ดนี้เป็นกราฟไม่ได้ ดูชนิดที่รองรับใต้ช่องโค้ด");
    if (!title.trim() || !summary.trim())
      return setFormError("ใส่ชื่อกราฟและสรุปก่อน เพราะ Google และ AI อ่านจากข้อความส่วนนี้");
    if (sourceUrl.trim() && !/^https?:\/\/\S+$/i.test(sourceUrl.trim()))
      return setFormError("ลิงก์แหล่งที่มาต้องขึ้นต้นด้วย https://");
    const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
    onSave({
      kind,
      code: encodeCode(unfence(code)),
      height: px,
      title: oneLine(title),
      summary: oneLine(summary),
      rows: parseTable(table),
      source: oneLine(source),
      sourceUrl: sourceUrl.trim(),
    });
  }

  const label = "mb-1 block text-sm font-medium text-ink/85";

  return createPortal(
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-black/70 p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="กราฟ / โค้ด"
        className="mx-auto w-full max-w-6xl rounded-2xl border border-line/15 bg-space-light p-5 text-ink sm:p-6"
        onKeyDown={(e) => {
          // React passes these up to the article form behind; keep them here.
          e.stopPropagation();
          if (e.key === "Escape") onClose();
        }}
      >
        <h2 className="font-display text-xl font-bold">{initial ? "แก้ไขกราฟ" : "เพิ่มกราฟ / โค้ด"}</h2>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="mr-auto font-medium text-ink/85">โค้ด</span>
                <span className="text-muted">ตัวอย่าง</span>
                {EXAMPLES.map((x) => (
                  <button
                    key={x.name}
                    type="button"
                    onClick={() => {
                      if (!trimmed || window.confirm("แทนที่โค้ดที่มีอยู่ด้วยตัวอย่างนี้ไหม")) setCode(x.code);
                    }}
                    className="rounded-full border border-line/20 px-3 py-1 text-ink/85 hover:border-cyan/60 hover:text-cyan"
                  >
                    {x.name}
                  </button>
                ))}
              </div>
              <textarea
                autoFocus
                aria-label="โค้ด"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  if (!e.dataTransfer.files.length) return;
                  e.preventDefault();
                  loadFile(e.dataTransfer.files[0]);
                }}
                spellCheck={false}
                placeholder="วางโค้ดที่นี่ หรือลากไฟล์มาวาง"
                className={`${field} h-64 resize-y whitespace-pre font-mono text-xs leading-relaxed`}
              />
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                <label className="cursor-pointer rounded-lg border border-line/20 px-3 py-1.5 hover:border-cyan/60 hover:text-cyan">
                  เลือกไฟล์
                  <input
                    type="file"
                    accept=".html,.htm,.svg,.mmd,.mermaid,.txt,text/html,image/svg+xml,text/plain"
                    className="sr-only"
                    onChange={(e) => {
                      loadFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {onImportText && (
                  <button type="button" onClick={onImportText} className="text-cyan underline underline-offset-4">
                    นำเข้าเฉพาะข้อความจากไฟล์นี้แทน
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                รองรับ HTML ที่มี CSS และ JavaScript (เช่น Chart.js, ECharts, Plotly, D3), SVG และ Mermaid สำหรับ Flowchart
                กับแผนภาพ ส่วน Python หรือ R ให้ส่งออกเป็น HTML ก่อน
              </p>
            </div>

            <div>
              <p className={label}>ตัวอย่าง</p>
              {trimmed && !kind ? (
                <p className="rounded-lg border border-amber-500/40 px-3 py-2 text-sm">
                  เบราว์เซอร์แสดงโค้ดนี้เป็นกราฟไม่ได้ ถ้าเป็น JavaScript ให้ใส่ไว้ในไฟล์ HTML ก่อน
                </p>
              ) : (
                !trimmed && <p className="rounded-lg border border-line/15 px-3 py-8 text-center text-sm text-muted">วางโค้ดแล้วกราฟจะขึ้นตรงนี้</p>
              )}
              <div className={`blog-viz ${kind && !tooLong ? "" : "hidden"}`}>
                <div ref={preview} className="blog-viz-frame" />
              </div>
              {runError && <p className="mt-2 break-words text-sm text-red-500">โค้ดแจ้งข้อผิดพลาด: {runError}</p>}
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <p className="rounded-lg border border-line/15 px-3 py-2 text-sm leading-relaxed text-ink/85">
              Google และ AI มักอ่านตัวกราฟไม่ได้ จึงอ่านจากข้อความด้านล่างนี้แทน ข้อความจะแสดงคู่กับกราฟในบทความ
            </p>
            <label className="block">
              <span className={label}>ชื่อกราฟ (จำเป็น)</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น นักศึกษาเข้าใหม่ ปี 2564 ถึง 2569" className={field} />
            </label>
            <label className="block">
              <span className={label}>สรุปสิ่งที่กราฟบอก (จำเป็น)</span>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={3}
                placeholder="เช่น ปี 2569 มีนักศึกษาเข้าใหม่ 525,851 คน ลดลง 4.36% จากปี 2568"
                className={field}
              />
              <span className="mt-1 block text-xs text-muted">เขียนเป็นคำตอบ 1 ถึง 2 ประโยค มีตัวเลขสำคัญ ปี และหน่วย</span>
            </label>
            <div>
              <div className="mb-1 flex items-center justify-between gap-3">
                <label htmlFor="viz-table" className="text-sm font-medium text-ink/85">
                  ตารางตัวเลข
                </label>
                <button
                  type="button"
                  disabled={!kind}
                  onClick={() => {
                    asked.current = true;
                    run.current?.askRows();
                  }}
                  className="text-sm text-cyan underline underline-offset-4 disabled:opacity-40"
                >
                  ดึงตัวเลขจากกราฟ
                </button>
              </div>
              <textarea
                id="viz-table"
                value={table}
                onChange={(e) => {
                  tableTouched.current = true;
                  setTable(e.target.value);
                }}
                rows={6}
                spellCheck={false}
                placeholder={"ปี\tจำนวน\n2568\t549,807\n2569\t525,851"}
                className={`${field} resize-y whitespace-pre font-mono text-xs leading-relaxed`}
              />
              <span className="mt-1 block text-xs text-muted">{note ?? "แถวแรกเป็นหัวตาราง คัดลอกจาก Excel หรือ Google Sheets มาวางได้"}</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={label}>แหล่งที่มา</span>
                <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="เช่น สป.อว. ข้อมูล ณ 14 พ.ย. 2569" className={field} />
              </label>
              <label className="block">
                <span className={label}>ลิงก์แหล่งที่มา</span>
                <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://" className={field} />
              </label>
            </div>
            <label className="block">
              <span className={label}>ความสูงของกราฟ (พิกเซล)</span>
              <input
                type="number"
                min={80}
                max={3000}
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="เว้นว่างเพื่อปรับตามกราฟ"
                className={field}
              />
            </label>
          </div>
        </div>

        {formError && (
          <p role="alert" className="mt-5 rounded-lg border border-red-500/40 px-3 py-2 text-sm text-red-500">
            {formError}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-ghost">
            ยกเลิก
          </button>
          <button type="button" onClick={save} className="btn-neon">
            {initial ? "บันทึกกราฟ" : "เพิ่มลงบทความ"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
