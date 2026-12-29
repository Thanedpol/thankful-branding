"use client";

import { useRef, useState } from "react";
import Image from "@/components/SmartImage";
import Link from "next/link";
import {
  saveShopProduct,
  deleteShopProduct,
  toggleShopProductStatus,
  duplicateShopProduct,
} from "@/app/admin/shop-actions";
import RichTextEditor from "./RichTextEditor";
import AdminSearch from "./AdminSearch";
import { useScrollJumpGuard } from "./use-scroll-jump-guard";
import { thrownSaveMessage } from "./save-error";
import { useDirtyGuard } from "./use-dirty-guard";
import PrivateFileUpload from "./PrivateFileUpload";
import { compressImage } from "@/lib/compress-image";
import { frameCover } from "@/lib/frame-cover";
import {
  billingLabel,
  discountPercent,
  formatPrice,
  isSoldOut,
  majorToMinor,
  minorToMajor,
  publishBlockers,
  slugifyProduct,
  DOWNLOAD_WINDOW_DAYS,
} from "@/lib/shop";
import type { ShopBilling, ShopProduct, ShopProductKind } from "@/lib/types";

/** Headline numbers for the strip across the top. Computed on the server. */
export interface ShopStats {
  currency: string;
  /** Satang, last 12 months, paid + fulfilled only. */
  revenue: number;
  /** Satang, last 30 days — the "is it still selling?" number. */
  revenue30: number;
  orders: number;
  pending: number;
  published: number;
}

const field =
  "w-full rounded-lg border border-line/10 bg-surface/[0.03] px-3 py-2 text-sm text-ink placeholder:text-ink/30 outline-none focus:border-cyan/50";

const KIND_LABEL: Record<ShopProductKind, string> = {
  digital: "ดิจิทัล",
  service: "บริการ",
};

const BILLINGS: ShopBilling[] = ["one_time", "month", "year"];

/** Starting text for a new file product; 5 is shop_orders.download_limit's default. */
const DIGITAL_NOTE = `ชำระเงินแล้วดาวน์โหลดไฟล์ได้ทันที และส่งลิงก์ไปที่อีเมลด้วย ดาวน์โหลดได้ 5 ครั้งภายใน ${DOWNLOAD_WINDOW_DAYS} วัน`;

/** What the last save did, for the message above the list. */
type Saved = { id: string; slug: string; title: string; published: boolean };

/** Which of the two Stripe settings the server has. */
export interface PaymentSetup {
  key: boolean;
  webhook: boolean;
  webhookUrl: string;
}

export default function ShopManager({
  products,
  stats,
  payments,
}: {
  products: ShopProduct[];
  stats: ShopStats;
  payments: PaymentSetup;
}) {
  const [editing, setEditing] = useState<ShopProduct | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          (p.tagline ?? "").toLowerCase().includes(q) ||
          KIND_LABEL[p.kind].includes(q)
      )
    : products;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">// Commerce</p>
          <h1 className="font-display text-3xl font-bold">ร้านค้า</h1>
        </div>
        <div className="flex w-full items-center gap-3 sm:w-auto">
          <AdminSearch value={query} onChange={setQuery} placeholder="ค้นหาสินค้า / slug…" />
          <button onClick={() => setEditing("new")} className="btn-neon shrink-0 whitespace-nowrap">
            + เพิ่มสินค้า
          </button>
        </div>
      </div>

      {saved && (
        <p
          role="status"
          className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-green-400/30 bg-green-400/10 px-4 py-3 text-sm text-ink"
        >
          <span>
            {saved.published ? "เผยแพร่แล้ว" : "บันทึกฉบับร่างแล้ว"}: {saved.title}
          </span>
          <Link
            href={saved.published ? `/shop/${saved.slug}` : `/admin/shop-preview/${saved.id}`}
            target="_blank"
            className="text-cyan underline underline-offset-4"
          >
            {saved.published ? "ดูหน้าสินค้า" : "ดูตัวอย่าง"}
          </Link>
        </p>
      )}

      {!(payments.key && payments.webhook) && <PaymentNotice payments={payments} />}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="ยอดขายรวม"
          value={formatPrice(stats.revenue, stats.currency)}
          sub={`30 วันล่าสุด ${formatPrice(stats.revenue30, stats.currency)}`}
          accent
        />
        <Stat label="ออเดอร์ทั้งหมด" value={stats.orders.toLocaleString()} sub="12 เดือนล่าสุด" />
        <Stat
          label="รอดำเนินการ"
          value={stats.pending.toLocaleString()}
          sub={stats.pending > 0 ? "ยังไม่ชำระเงิน" : "เคลียร์หมดแล้ว"}
          warn={stats.pending > 0}
        />
        <Stat
          label="สินค้าที่เผยแพร่"
          value={`${stats.published} / ${products.length}`}
          sub="ที่ลูกค้ามองเห็น"
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/admin/shop/orders" className="btn-ghost text-xs">
          ดูออเดอร์ทั้งหมด →
        </Link>
        <Link
          href="/shop"
          target="_blank"
          className="font-mono text-xs uppercase tracking-wider text-cyan/70 hover:text-cyan"
        >
          ↗ เปิดหน้าร้าน
        </Link>
      </div>

      {q && (
        <p className="mb-2 font-mono text-[11px] text-muted">
          พบ {filtered.length} จาก {products.length} สินค้า
        </p>
      )}

      <div className="glass divide-y divide-line/[0.06]">
        {products.length === 0 ? (
          <p className="p-6 font-mono text-sm text-muted">
            ยังไม่มีสินค้า — กด “+ เพิ่มสินค้า” เพื่อเริ่มขาย
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-6 font-mono text-sm text-muted">ไม่พบสินค้าที่ตรงกับ “{query}”</p>
        ) : (
          filtered.map((p) => <Row key={p.id} p={p} onEdit={() => setEditing(p)} />)
        )}
      </div>

      {editing && (
        <Editor
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(s) => {
            setSaved(s);
            setEditing(null);
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </div>
  );
}

/** Buyers can't pay until both Stripe settings are on the server. */
function PaymentNotice({ payments }: { payments: PaymentSetup }) {
  return (
    <div className="mb-6 space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-ink">
      <p className="font-semibold text-amber-300">
        ลูกค้ายังจ่ายเงินไม่ได้ เพราะยังตั้งค่า Stripe ในเว็บไม่ครบ
      </p>
      <ol className="list-decimal space-y-1 pl-5">
        {!payments.webhook && (
          <li>
            ใน Stripe เปิด Developers → Webhooks เพิ่มปลายทาง{" "}
            <code className="break-all text-cyan">{payments.webhookUrl}</code> แล้วเลือก 3 เหตุการณ์:{" "}
            <code>checkout.session.completed</code>,{" "}
            <code>checkout.session.async_payment_succeeded</code>, <code>invoice.paid</code>
          </li>
        )}
        <li>
          ใน Vercel เปิด Settings → Environment Variables ใส่{" "}
          {[
            !payments.key && "STRIPE_SECRET_KEY (จาก Stripe → API keys)",
            !payments.webhook && "STRIPE_WEBHOOK_SECRET (Signing secret ของ Webhook ข้อ 1)",
          ]
            .filter(Boolean)
            .join(" และ ")}
        </li>
        <li>กด Redeploy แล้วข้อความนี้จะหายไป</li>
      </ol>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  accent,
  warn,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  warn?: boolean;
}) {
  return (
    <div className={`glass p-4 ${accent ? "border-cyan/20" : ""}`}>
      <p className="font-mono text-[10px] uppercase tracking-wider text-muted">{label}</p>
      <p
        className={`mt-1 font-display text-2xl font-bold ${
          accent ? "text-gradient" : warn ? "text-amber-300" : ""
        }`}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 font-mono text-[10px] text-muted">{sub}</p>}
    </div>
  );
}

function Row({ p, onEdit }: { p: ShopProduct; onEdit: () => void }) {
  const off = discountPercent(p);
  const published = p.status === "published";
  const soldOut = isSoldOut(p);

  return (
    <div className="flex flex-wrap items-center gap-4 p-4">
      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md bg-surface/5">
        {p.cover_image_url && (
          <Image
            src={p.cover_image_url}
            alt=""
            fill
            unoptimized={p.cover_image_url.endsWith(".svg")}
            className="object-cover"
            sizes="64px"
          />
        )}
      </div>

      <div className="min-w-0 flex-1 basis-56">
        <p className="truncate font-body font-medium">
          {p.featured && <span className="mr-2 text-cyan">★</span>}
          {p.title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-line/15 px-1.5 py-0.5 text-muted">
            {KIND_LABEL[p.kind]}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 ${
              published
                ? "border border-green-400/30 text-green-400"
                : "border border-line/15 text-muted"
            }`}
          >
            {published ? "แสดงอยู่" : "ฉบับร่าง"}
          </span>
          {p.badge && (
            <span className="rounded border border-cyan/30 px-1.5 py-0.5 text-cyan/80">
              {p.badge}
            </span>
          )}
          {soldOut && (
            <span className="rounded border border-red-400/30 px-1.5 py-0.5 text-red-400">
              หมด
            </span>
          )}
          <span className="text-ink/30">/{p.slug}</span>
        </p>
      </div>

      <div className="w-28 shrink-0 text-right">
        <p className="font-body text-sm">
          {p.price > 0 ? formatPrice(p.price, p.currency) : "ยังไม่ตั้งราคา"}
          {p.price > 0 && p.billing !== "one_time" && (
            <span className="font-mono text-[10px] text-muted">
              {p.billing === "month" ? " /ด." : " /ปี"}
            </span>
          )}
        </p>
        {off !== null && !!p.compare_at_price && (
          <p className="font-mono text-[10px] text-muted">
            <span className="line-through">{formatPrice(p.compare_at_price, p.currency)}</span>{" "}
            <span className="text-cyan">−{off}%</span>
          </p>
        )}
      </div>

      <div className="w-24 shrink-0 text-right font-mono text-[11px] text-muted">
        <p>ขาย {p.sold_count}</p>
        <p>คงเหลือ {p.stock === null ? "∞" : p.stock}</p>
      </div>

      <p className="w-12 shrink-0 text-right font-mono text-[11px] text-ink/30">
        #{p.display_order}
      </p>

      <div className="flex shrink-0 items-center gap-3">
        <Link
          href={published ? `/shop/${p.slug}` : `/admin/shop-preview/${p.id}`}
          target="_blank"
          className="w-16 text-right text-xs text-cyan/70 hover:text-cyan"
        >
          {published ? "ดูสินค้า" : "ดูตัวอย่าง"}
        </Link>
        <form
          action={toggleShopProductStatus}
          onSubmit={(e) => {
            const missing = published ? [] : publishBlockers(p);
            if (!missing.length) return;
            e.preventDefault();
            window.alert(`ยังเผยแพร่ไม่ได้ ต้องทำก่อน:\n• ${missing.join("\n• ")}`);
          }}
        >
          <input type="hidden" name="id" value={p.id} />
          <button
            title={published ? "กำลังแสดงในหน้าร้าน — กดเพื่อซ่อน" : "ซ่อนอยู่ — กดเพื่อเผยแพร่"}
            aria-label={published ? "ซ่อนสินค้า" : "เผยแพร่สินค้า"}
            className={`text-sm ${published ? "opacity-100" : "opacity-45"} hover:opacity-100`}
          >
            {published ? "👁" : "🚫"}
          </button>
        </form>
        <form action={duplicateShopProduct}>
          <input type="hidden" name="id" value={p.id} />
          <button
            title="ทำสำเนาเป็นฉบับร่าง"
            className="font-mono text-xs uppercase tracking-wider text-ink/40 hover:text-cyan"
          >
            ทำสำเนา
          </button>
        </form>
        <button
          onClick={onEdit}
          className="font-mono text-xs uppercase tracking-wider text-cyan/70 hover:text-cyan"
        >
          แก้ไข
        </button>
        <form
          action={deleteShopProduct}
          onSubmit={(e) => {
            if (
              !window.confirm(
                `ลบ “${p.title}” ถาวร?\n\n` +
                  `ประวัติออเดอร์ยังอยู่ แต่ลิงก์ดาวน์โหลดของคนที่ซื้อไปแล้วจะใช้ไม่ได้อีก\n` +
                  `ถ้าแค่อยากเอาออกจากหน้าร้าน ให้กดปุ่มรูปตาซ่อนแทน`
              )
            )
              e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={p.id} />
          <button className="font-mono text-xs uppercase tracking-wider text-red-400/70 hover:text-red-400">
            ลบ
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Editor ─────────────────────────────────────────────────────────────────
function Editor({
  item,
  onClose,
  onSaved,
}: {
  item: ShopProduct | null;
  onClose: () => void;
  onSaved: (s: Saved) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollJumpGuard(scrollRef);
  const { guardClose, formProps } = useDirtyGuard();

  const currency = item?.currency ?? "thb";
  const live = item?.status === "published";
  const [kind, setKind] = useState<ShopProductKind>(item?.kind ?? "digital");
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [price, setPrice] = useState(
    item && item.price > 0 ? String(minorToMajor(item.price, currency)) : ""
  );
  const [compare, setCompare] = useState(
    item?.compare_at_price ? String(minorToMajor(item.compare_at_price, currency)) : ""
  );
  const [billing, setBilling] = useState<ShopBilling>(item?.billing ?? "one_time");
  const [more, setMore] = useState(false);
  // Uploads still running; saving now would store the product without them.
  const [uploads, setUploads] = useState(0);
  const onBusy = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));
  const [saving, setSaving] = useState<"draft" | "published" | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const finalSlug = slugifyProduct(slug) || slugifyProduct(title);

  async function save(form: HTMLFormElement, status: "draft" | "published") {
    if (saving || uploads > 0) return;
    const fd = new FormData(form);
    fd.set("status", status);
    setSaveError(null);

    if (status === "published") {
      const missing = publishBlockers({
        title,
        kind,
        price: majorToMinor(Number(price) || 0, currency),
        currency,
        file_path: String(fd.get("file_path") ?? "") || null,
        external_url: String(fd.get("external_url") ?? "").trim() || null,
      });
      if (missing.length) {
        setSaveError(`ยังเผยแพร่ไม่ได้ ต้องทำก่อน: ${missing.join(" · ")}`);
        return;
      }
    }

    setSaving(status);
    try {
      const res = await saveShopProduct(fd);
      if (res.error || !res.saved) {
        setSaveError(res.error ?? "บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
      }
      onSaved(res.saved);
    } catch (err) {
      setSaveError(thrownSaveMessage(err));
    } finally {
      // A rejected save would otherwise leave the button disabled for good,
      // stranding the admin's unsaved work.
      setSaving(null);
    }
  }

  const draftButton = (
    <button
      key="draft"
      type="submit"
      name="status"
      value="draft"
      disabled={!!saving || uploads > 0}
      className="btn-ghost disabled:opacity-50"
    >
      {saving === "draft" ? "กำลังบันทึก…" : live ? "ซ่อนจากหน้าร้าน" : "บันทึกฉบับร่าง"}
    </button>
  );
  const publishButton = (
    <button
      key="published"
      type="submit"
      name="status"
      value="published"
      disabled={!!saving || uploads > 0}
      className="btn-neon flex-1 disabled:opacity-50"
    >
      {saving === "published" ? "กำลังบันทึก…" : live ? "บันทึกและแสดงบนหน้าร้าน" : "เผยแพร่ขึ้นหน้าร้าน"}
    </button>
  );

  return (
    <div
      ref={scrollRef}
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
    >
      <div className="fixed inset-0 bg-space" onClick={guardClose(onClose)} />
      <form
        onChange={formProps.onChange}
        onInput={() => {
          formProps.onInput();
          setSaveError(null); // the list of what's missing is out of date now
        }}
        // onSubmit, not `action`: React resets an action form's fields when the
        // action finishes, which would wipe the edits on a failed save.
        onSubmit={(ev) => {
          ev.preventDefault();
          const by = (ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          const status = by?.value === "published" || (!by && live) ? "published" : "draft";
          void save(ev.currentTarget, status);
        }}
        // The browser can't point at an invalid field inside a closed section.
        onInvalidCapture={() => setMore(true)}
        className="glass relative z-10 my-4 w-full max-w-2xl space-y-6 bg-space-light p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold">
            {item ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
          </h2>
          {item && (
            <Link
              href={live ? `/shop/${item.slug}` : `/admin/shop-preview/${item.id}`}
              target="_blank"
              className="text-xs text-cyan hover:underline"
            >
              {live ? "ดูหน้าสินค้า ↗" : "ดูตัวอย่าง ↗"}
            </Link>
          )}
        </div>
        {item && <input type="hidden" name="id" value={item.id} />}
        <input type="hidden" name="currency" value={currency} />

        <Section title="1. สินค้า">
          <Label l="ชื่อสินค้า">
            <input
              name="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={field}
            />
          </Label>
          <Label l="คำโปรยสั้น ๆ ใต้ชื่อ">
            <input
              name="tagline"
              defaultValue={item?.tagline ?? ""}
              placeholder="E-Book ภาษาไทย 80 หน้า พร้อมแบบฟอร์มใช้งานจริง"
              className={field}
            />
          </Label>
          <div>
            <Label l="ชื่อลิงก์ (ภาษาอังกฤษ)">
              <input
                name="slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={slugifyProduct(title) || "my-ebook"}
                className={field}
              />
            </Label>
            <p className="mt-1.5 break-all text-xs text-muted">
              {finalSlug
                ? `ลิงก์สินค้า: /shop/${finalSlug}`
                : title.trim()
                  ? "ชื่อสินค้าไม่มีตัวอักษรอังกฤษ พิมพ์ชื่อลิงก์สั้น ๆ เช่น ai-video-guide"
                  : "เว้นว่างได้ ระบบจะสร้างจากชื่อสินค้าให้"}
            </p>
            {live && finalSlug !== item?.slug && (
              <p className="mt-1 text-xs text-amber-300">ลิงก์เดิมที่เคยแชร์ไปแล้วจะเปิดไม่ได้</p>
            )}
          </div>
          <Label l="ประเภท">
            <select
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as ShopProductKind)}
              className={field}
            >
              <option value="digital" className="bg-space">
                ไฟล์ดิจิทัล เช่น E-Book (ส่งไฟล์ให้อัตโนมัติ)
              </option>
              <option value="service" className="bg-space">
                บริการ (ติดต่อส่งมอบเอง)
              </option>
            </select>
          </Label>
        </Section>

        <Section title="2. ไฟล์และการส่งมอบ">
          {kind === "digital" && (
            <PrivateFileUpload
              name="file_path"
              defaultValue={item?.file_path ?? ""}
              bucket="shop-files"
              label="ไฟล์ที่ลูกค้าจะได้รับ"
              hint="เช่น PDF หรือ ZIP ไม่เกิน 50 MB ดาวน์โหลดได้เฉพาะคนที่จ่ายเงินแล้ว"
              onBusy={onBusy}
            />
          )}
          <Label
            key={kind}
            l={kind === "digital" ? "ข้อความบอกวิธีรับไฟล์" : "หลังจ่ายเงินแล้วลูกค้าต้องทำอะไรต่อ"}
          >
            <textarea
              name="delivery_note"
              rows={2}
              defaultValue={item?.delivery_note ?? (kind === "digital" ? DIGITAL_NOTE : "")}
              placeholder="ทีมงานติดต่อกลับทางอีเมลภายใน 24 ชั่วโมงเพื่อนัดเวลา"
              className={`${field} resize-none`}
            />
          </Label>
        </Section>

        <Section title="3. รูปภาพ">
          <CoverImageField
            name="cover_image_url"
            defaultValue={item?.cover_image_url ?? ""}
            onBusy={onBusy}
          />
          <GalleryEditor defaultValue={item?.gallery ?? []} onBusy={onBusy} />
        </Section>

        <Section title="4. ราคา">
          <div className="grid gap-4 sm:grid-cols-2">
            <Label l="ราคาขาย (บาท)">
              <BahtInput name="price" value={price} onChange={setPrice} />
            </Label>
            <Label l="ราคาก่อนลด (ไม่มีให้เว้นว่าง)">
              <BahtInput name="compare_at_price" value={compare} onChange={setCompare} />
            </Label>
          </div>
          <PricePreview price={price} compare={compare} billing={billing} currency={currency} />
        </Section>

        <Section title="5. รายละเอียด">
          {/* Not wrapped in <Label> — a <label> would forward toolbar clicks
              into the editor's first control instead of firing the button. */}
          <div>
            <span className="mb-1 block text-xs text-muted">คำอธิบายสินค้า</span>
            <RichTextEditor name="description" defaultValue={item?.description ?? ""} />
          </div>
          <Label l="สิ่งที่ลูกค้าจะได้รับ (บรรทัดละ 1 ข้อ)">
            <textarea
              name="features"
              rows={4}
              defaultValue={item?.features.join("\n") ?? ""}
              placeholder={"ไฟล์ PDF 80 หน้า\nแบบฟอร์ม 10 ชุด"}
              className={`${field} resize-y leading-relaxed`}
            />
          </Label>
        </Section>

        <details
          open={more}
          onToggle={(e) => setMore(e.currentTarget.open)}
          className="rounded-xl border border-line/10 p-4"
        >
          <summary className="cursor-pointer text-sm text-ink">
            ตั้งค่าเพิ่มเติม (ป้าย สต็อก รอบเก็บเงิน ลำดับ)
          </summary>
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Label l="ป้ายบนรูป">
                <input
                  name="badge"
                  defaultValue={item?.badge ?? ""}
                  placeholder="ใหม่"
                  className={field}
                />
              </Label>
              <Label l="รอบการเรียกเก็บ">
                <select
                  name="billing"
                  value={billing}
                  onChange={(e) => setBilling(e.target.value as ShopBilling)}
                  className={field}
                >
                  {BILLINGS.map((b) => (
                    <option key={b} value={b} className="bg-space">
                      {billingLabel(b)}
                    </option>
                  ))}
                </select>
              </Label>
              <Label l="สต็อก (เว้นว่าง = ไม่จำกัด)">
                <input
                  type="number"
                  min={0}
                  name="stock"
                  defaultValue={item?.stock ?? ""}
                  className={field}
                />
                {/* What the field showed when the editor opened. The server only
                    writes stock if the admin changed it, so sales recorded while
                    this editor was open are not overwritten. */}
                <input
                  type="hidden"
                  name="stock_loaded"
                  value={item ? String(item.stock ?? "") : ""}
                />
                {item && <input type="hidden" name="stock_known" value="1" />}
              </Label>
              <Label l="ลำดับ (เลขน้อยแสดงก่อน)">
                <input
                  type="number"
                  name="display_order"
                  defaultValue={item?.display_order ?? 0}
                  className={field}
                />
              </Label>
            </div>
            <Label l="ลิงก์ร้านอื่น (ใส่เมื่ออยากให้ปุ่มซื้อพาไปขายที่อื่น)">
              <input
                type="url"
                name="external_url"
                defaultValue={item?.external_url ?? ""}
                placeholder="https://shopee.co.th/…"
                className={field}
              />
            </Label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="featured"
                defaultChecked={item?.featured}
                className="accent-cyan"
              />
              ปักหมุดไว้บนสุดของร้าน
            </label>
          </div>
        </details>

        {item && (
          <p className="text-xs text-muted">
            ขายไปแล้ว {item.sold_count} ชิ้น · แก้ไขล่าสุด{" "}
            {new Date(item.updated_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}
          </p>
        )}

        {saveError && (
          <p
            role="alert"
            className="whitespace-pre-line rounded-md border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400"
          >
            {saveError}
          </p>
        )}
        {uploads > 0 && <p className="text-sm text-muted">รออัปโหลดไฟล์ให้เสร็จก่อนบันทึก</p>}

        {/* Enter presses the first submit button, so the first is always the one
            that keeps the product as it is: hidden stays hidden, live stays live. */}
        <div className="flex flex-wrap gap-3 pt-2">
          {live ? [publishButton, draftButton] : [draftButton, publishButton]}
          <button type="button" onClick={guardClose(onClose)} className="btn-ghost">
            ยกเลิก
          </button>
        </div>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-xl border border-line/10 p-4">
      <legend className="px-2 text-sm font-semibold text-cyan">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Label({ l, children }: { l: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">
        {l}
      </span>
      {children}
    </label>
  );
}

function BahtInput({
  name,
  value,
  onChange,
  required,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-ink/40">
        ฿
      </span>
      <input
        type="number"
        min={0}
        step="0.01"
        name={name}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        className={`${field} pl-7`}
      />
    </div>
  );
}

/**
 * Prices are stored in satang but typed in baht, and a slipped decimal turns
 * ฿1,490 into ฿14.90 without anything looking wrong. Echo back exactly what a
 * buyer will see, computed through the same helper the storefront uses.
 */
function PricePreview({
  price,
  compare,
  billing,
  currency,
}: {
  price: string;
  compare: string;
  billing: ShopBilling;
  currency: string;
}) {
  const p = Number(price);
  const c = Number(compare);
  if (!price.trim() || !Number.isFinite(p)) {
    return <p className="font-mono text-[11px] text-muted">ใส่ราคาเพื่อดูตัวอย่าง</p>;
  }

  const minor = majorToMinor(p, currency);
  const compareMinor = compare.trim() && Number.isFinite(c) ? majorToMinor(c, currency) : null;
  const off = discountPercent({ price: minor, compare_at_price: compareMinor });
  const suffix = billing === "month" ? " / เดือน" : billing === "year" ? " / ปี" : "";

  return (
    <p className="flex flex-wrap items-baseline gap-2 rounded-lg border border-cyan/20 bg-cyan/[0.04] px-3 py-2 font-mono text-[11px] text-muted">
      ลูกค้าจะเห็นราคานี้:
      <span className="font-display text-base font-bold text-ink">
        {formatPrice(minor, currency)}
        {suffix}
      </span>
      {compareMinor !== null && (
        <span className="line-through text-ink/30">{formatPrice(compareMinor, currency)}</span>
      )}
      {off !== null && <span className="text-cyan">ลด {off}%</span>}
      <span className="text-ink/25">({minor.toLocaleString()} สตางค์)</span>
    </p>
  );
}

/** Public URL for an object we uploaded but only got a storage path back for. */
function publicUrlFor(bucket: string, path: string) {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

/**
 * Cover picker for the public "shop-images" bucket. /api/admin-upload only
 * returns a ready-made `publicUrl` for the buckets it was written against, so
 * fall back to building the URL from the object path it always returns —
 * otherwise an upload here appears to succeed and stores an empty cover.
 */
function CoverImageField({
  name,
  defaultValue,
  onBusy,
}: {
  name: string;
  defaultValue: string;
  onBusy: (busy: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(defaultValue);
  const [busy, setBusy] = useState(false);
  const [framed, setFramed] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    onBusy(true);
    setErr(null);

    const cover = await frameCover(file);
    const fd = new FormData();
    fd.append("file", cover.file);
    fd.append("bucket", "shop-images");
    try {
      const res = await fetch("/api/admin-upload", { method: "POST", body: fd });
      const data = await res.json();
      const next = res.ok
        ? data.publicUrl || (data.path ? publicUrlFor("shop-images", data.path) : "")
        : "";
      if (next) {
        setUrl(next);
        setFramed(cover.framed);
      } else setErr(data.error || "อัปโหลดไม่สำเร็จ");
    } catch {
      setErr("อัปโหลดไม่สำเร็จ");
    }
    setBusy(false);
    onBusy(false);
  }

  return (
    <div>
      <span className="mb-1 block text-xs text-muted">
        รูปหน้าปก
      </span>
      <input type="hidden" name={name} value={url} />

      <div className="flex flex-wrap items-start gap-3">
        <div className="relative aspect-[16/9] w-40 shrink-0 overflow-hidden rounded-md border border-line/10 bg-surface/5">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted">
              ยังไม่มีรูป
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 basis-56 space-y-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="rounded-lg border border-cyan/40 bg-cyan/10 px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-50"
          >
            {busy ? "กำลังอัปโหลด…" : "⬆ อัปโหลดรูป"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={onFile}
            className="hidden"
          />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="หรือวางลิงก์รูป https://…"
            className={`${field} font-mono text-xs`}
          />
          <p className="text-xs leading-relaxed text-muted">
            {framed
              ? "จัดปกลงกรอบแนวนอนให้แล้ว เห็นครบทั้งเล่ม"
              : "ใช้ปกหนังสือแนวตั้งได้เลย ระบบจะจัดลงกรอบแนวนอนให้"}
          </p>
          {err && <p className="text-xs text-red-400">{err}</p>}
        </div>
      </div>
    </div>
  );
}

function GalleryEditor({
  defaultValue,
  onBusy,
}: {
  defaultValue: string[];
  onBusy: (busy: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urls, setUrls] = useState<string[]>(defaultValue);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = (i: number, v: string) =>
    setUrls((prev) => prev.map((u, idx) => (idx === i ? v : u)));
  const remove = (i: number) => setUrls((prev) => prev.filter((_, idx) => idx !== i));

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    onBusy(true);
    setErr(null);

    for (const file of files) {
      const fd = new FormData();
      fd.append("file", await compressImage(file).catch(() => file));
      fd.append("bucket", "shop-images");
      try {
        const res = await fetch("/api/admin-upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setErr(data.error || "อัปโหลดไม่สำเร็จ");
          break;
        }
        const url = data.publicUrl || (data.path ? publicUrlFor("shop-images", data.path) : "");
        if (url) setUrls((prev) => [...prev, url]);
      } catch {
        setErr("อัปโหลดไม่สำเร็จ");
        break;
      }
    }
    setBusy(false);
    onBusy(false);
  }

  return (
    <div>
      <span className="mb-1 block text-xs text-muted">
        ภาพตัวอย่างข้างใน ({urls.length} รูป แสดงเป็นสี่เหลี่ยมจัตุรัส)
      </span>
      <input type="hidden" name="gallery" value={JSON.stringify(urls)} />

      <div className="space-y-2">
        {urls.map((u, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded border border-line/10 bg-surface/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {u && <img src={u} alt="" className="h-full w-full object-cover" />}
            </div>
            <input
              value={u}
              onChange={(e) => set(i, e.target.value)}
              placeholder="https://…"
              className={`${field} font-mono text-xs`}
            />
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label="ลบรูปนี้"
              className="shrink-0 px-2 font-mono text-xs text-ink/40 hover:text-red-400"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="rounded-lg border border-cyan/40 bg-cyan/10 px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-50"
        >
          {busy ? "กำลังอัปโหลด…" : "⬆ อัปโหลดรูป"}
        </button>
        <button
          type="button"
          onClick={() => setUrls((prev) => [...prev, ""])}
          className="btn-ghost text-xs"
        >
          + เพิ่มลิงก์
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          onChange={onFile}
          className="hidden"
        />
      </div>
      {err && <p className="mt-1 font-mono text-[10px] text-red-400">⚠ {err}</p>}
    </div>
  );
}

