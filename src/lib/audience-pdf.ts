import path from "path";
import PDFDocument from "pdfkit";
import { DAYS, duration, HEAVY, HOURS, percent, type AudienceReport, type Tally } from "@/lib/audience";
import { FINISHED } from "@/lib/reading";
import type { SearchReport } from "@/lib/search-insight";

/**
 * The audience report as an A4 PDF, for reading or sending on. The fonts are
 * read from disk when a report is made; next.config.mjs ships them with the route.
 */
const FONTS = path.join(process.cwd(), "src/assets/fonts");
const INK = "#14202e";
const MUTED = "#5b6b7c";
const ACCENT = "#0896a8";
const TRACK = "#e8eef2";
const MARGIN = 48;

const nf = (n: number) => n.toLocaleString("en-US");
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const words = new Intl.Segmenter("th", { granularity: "word" });

/** Tone mark + sara am must be written nikhahit, tone, sara aa for the marks to stack. */
const shape = (s: string) => s.replace(/([\u0E48-\u0E4B])\u0E33/g, "\u0E4D$1\u0E32");

export function buildAudiencePdf(r: AudienceReport, search: SearchReport, from: string, to: string): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: MARGIN,
    bufferPages: true,
    font: path.join(FONTS, "Anuphan-Regular.ttf"),
    info: { Title: `รายงานผู้อ่าน Thankful ${from} ถึง ${to}`, Author: "Thankful" },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.registerFont("text", path.join(FONTS, "Anuphan-Regular.ttf"));
  doc.registerFont("strong", path.join(FONTS, "Anuphan-SemiBold.ttf"));

  const width = doc.page.width - MARGIN * 2;
  const bottom = doc.page.height - MARGIN - 18;
  let y = MARGIN;

  const style = (font: "text" | "strong", size: number, color = INK) => doc.font(font).fontSize(size).fillColor(color);
  /** Breaks between Thai words, which carry no spaces for the library to break on. */
  const wrap = (text: string, max: number): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const { segment } of words.segment(text)) {
      if (line && doc.widthOfString(shape(line + segment).trimEnd()) > max) {
        lines.push(line.trimEnd());
        line = segment.trimStart();
      } else line += segment;
    }
    if (line.trim()) lines.push(line.trimEnd());
    return lines;
  };
  const put = (text: string, x: number, at: number, options: PDFKit.Mixins.TextOptions = {}) =>
    doc.text(shape(text), x, at, { lineBreak: false, ...options });
  const room = (height: number) => {
    if (y + height <= bottom) return;
    doc.addPage();
    y = MARGIN;
  };
  const paragraph = (text: string, x = MARGIN, max = width) => {
    const lines = wrap(text, max);
    const step = doc.currentLineHeight() * 1.18;
    room(lines.length * step);
    for (const l of lines) {
      put(l, x, y);
      y += step;
    }
  };
  const heading = (text: string, note?: string) => {
    room(90); // never leave a heading alone at the foot of a page
    y += 16;
    style("strong", 14);
    put(text, MARGIN, y);
    y += 22;
    if (note) {
      style("text", 9, MUTED);
      paragraph(note);
      y += 4;
    }
  };
  const bars = (rows: Pick<Tally, "label" | "views">[], whole: number, most = Math.max(1, ...rows.map((t) => t.views))) => {
    for (const t of rows) {
      style("text", 10);
      const lines = wrap(t.label, width - 90);
      room(lines.length * 15 + 14);
      const value = `${nf(t.views)} (${percent(t.views, whole)}%)`;
      put(value, MARGIN + width - doc.widthOfString(value), y);
      for (const l of lines) {
        put(l, MARGIN, y);
        y += 15;
      }
      doc.rect(MARGIN, y, width, 5).fill(TRACK);
      doc.rect(MARGIN, y, Math.max(1.5, (width * t.views) / most), 5).fill(ACCENT);
      y += 13;
    }
  };

  // ── Heading and headline numbers
  style("strong", 22);
  put("รายงานผู้อ่าน Thankful", MARGIN, y);
  y += 32;
  style("text", 11, MUTED);
  put(`${from} ถึง ${to} เวลาประเทศไทย`, MARGIN, y);
  y += 28;
  const facts = [
    ["ยอดอ่าน", nf(r.views)],
    ["ผู้อ่าน", nf(r.readers)],
    ["บทความที่มีคนเปิด", nf(r.posts.length)],
    ["ประเทศ", nf(r.countries.filter((c) => c.code).length)],
  ];
  facts.forEach(([label, value], i) => {
    const x = MARGIN + (width / facts.length) * i;
    style("text", 9, MUTED);
    put(label, x, y);
    style("strong", 20);
    put(value, x, y + 13);
  });
  y += 46;
  if (r.heavy) {
    style("text", 9, MUTED);
    paragraph(`ในนี้มี ${nf(r.heavy)} ครั้งจากคนที่เปิด ${HEAVY} บทความขึ้นไปในวันเดียว อาจเป็นการตรวจเว็บหรือบอต`);
  }

  if (!r.views) {
    y += 16;
    style("text", 11);
    paragraph("ช่วงนี้ยังไม่มีข้อมูลผู้อ่านให้วิเคราะห์");
  } else {
    // ── Findings and next steps
    heading("ข้อมูลบอกอะไร");
    for (const t of r.insights) {
      style("text", 10.5);
      room(20);
      doc.circle(MARGIN + 3, y + 8, 1.8).fill(ACCENT);
      doc.fillColor(INK);
      paragraph(t, MARGIN + 14, width - 14);
      y += 4;
    }
    heading("ควรทำอะไรต่อ");
    r.actions.forEach((a, i) => {
      style("strong", 10.5);
      room(40);
      put(`${i + 1}.`, MARGIN, y);
      paragraph(a.title, MARGIN + 14, width - 14);
      style("text", 9.5, MUTED);
      paragraph(a.why, MARGIN + 14, width - 14);
      y += 6;
    });

    // ── The charts
    heading("กลุ่มผู้อ่าน", "ประเมินจากหัวข้อบทความที่เปิดอ่าน เว็บไซต์ไม่ได้เก็บอายุ เพศ หรืออาชีพ");
    bars(r.groups, r.views);
    heading("Top posts", r.posts.length > 15 ? `15 อันดับแรกจาก ${r.posts.length} บทความ` : undefined);
    bars(r.posts.slice(0, 15), r.views);
    const d = r.reading;
    if (d?.visits) {
      const of = (rows: { label: string; visits: number }[]) => rows.map((x) => ({ label: x.label, views: x.visits }));
      heading("อ่านจบไหม", `วัดได้ ${nf(d.visits)} ครั้ง เวลาอ่านค่ากลาง ${duration(d.seconds)}`);
      bars(
        d.depth.map((p) => ({ label: p.percent === FINISHED ? "อ่านจนจบ" : `ถึง ${p.percent}% ของเนื้อหา`, views: p.visits })),
        d.visits,
        d.visits
      );
      if (d.targets.length) {
        heading("อ่านแล้วไปไหนต่อ", `${percent(d.continued, d.visits)}% ของการเปิดอ่านมีการกดไปต่อ`);
        bars(of(d.targets), d.visits, d.visits);
      }
      heading("มือถือหรือคอม");
      bars(of(d.devices), d.visits, d.visits);
    }
    if (search.status === "ok" && search.queries.length) {
      heading("คำค้นจาก Google", `รวม ${nf(search.clicks)} คลิก จากการแสดงผล ${nf(search.impressions)} ครั้ง ตัวเลขด้านล่างคือครั้งที่แสดง`);
      bars(search.queries.slice(0, 15).map((q) => ({ label: q.label, views: q.impressions })), Math.max(1, search.impressions));
    }
    heading("Top referrers");
    bars(r.channels, r.views);
    heading("Top countries");
    bars(r.countries.slice(0, 15), r.views);
    if (r.provinces.some((p) => p.code)) {
      heading("จังหวัดในไทย", "รวมกันเท่ากับยอดของไทย เว็บเริ่มเก็บจังหวัดเมื่อ 30 ธ.ค. 2569 จังหวัดประเมินจากเครือข่ายอินเทอร์เน็ต");
      bars(r.provinces.slice(0, 20), r.provinces.reduce((a, p) => a + p.views, 0));
    }

    // One row an hour, one column a day, on a single page.
    const first = 78;
    const cell = (width - first) / (DAYS.length + 1);
    const step = 17;
    const table = 20 + (HOURS.length + 1) * step;
    if (y + 38 + table > bottom) {
      doc.addPage();
      y = MARGIN;
    }
    heading("วันและเวลาที่คนอ่าน");
    const most = Math.max(1, ...r.hours.flat());
    const center = (text: string, i: number, at: number) =>
      put(text, MARGIN + first + cell * i + (cell - doc.widthOfString(shape(text))) / 2, at);
    style("text", 9, MUTED);
    put("เวลา (น.)", MARGIN, y);
    [...DAYS, "รวม"].forEach((d, i) => center(d, i, y));
    y += 17;
    HOURS.forEach((label, h) => {
      style("text", 9);
      put(label, MARGIN, y + 2);
      const row = r.hours.map((day) => day[h]);
      row.forEach((v, i) => {
        const x = MARGIN + first + cell * i;
        doc.rect(x + 1, y + 1, cell - 2, step - 2).fillOpacity(v ? 0.12 + 0.5 * (v / most) : 1).fill(v ? ACCENT : TRACK).fillOpacity(1);
        style("text", 9, v ? INK : MUTED);
        center(nf(v), i, y + 2);
      });
      style("strong", 9);
      center(nf(sum(row)), DAYS.length, y + 2);
      y += step;
    });
    style("strong", 9);
    put("รวม", MARGIN, y + 3);
    [...r.hours.map(sum), r.views].forEach((v, i) => center(nf(v), i, y + 3));
    y += step;
  }

  const pages = doc.bufferedPageRange().count;
  for (let i = 0; i < pages; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // writing in the margin would otherwise start a new page
    style("text", 8.5, MUTED);
    const label = `${i + 1} / ${pages}`;
    put(label, MARGIN + width - doc.widthOfString(label), doc.page.height - MARGIN + 6);
  }
  doc.end();
  return done;
}
