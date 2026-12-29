"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import OnQueryCleared from "@/components/OnQueryCleared";
import ProductCard, { type CardProduct } from "@/components/shop/ProductCard";
import { minorToMajor } from "@/lib/shop";
import type { ShopProductKind } from "@/lib/types";

/** A product card plus the words a search looks through (built on the server). */
export interface ShopItem extends CardProduct {
  id: string;
  kind: ShopProductKind;
  createdAt: string;
  text: string;
}

type Kind = "all" | ShopProductKind;
type Price = "all" | "low" | "mid" | "high";
type Sort = "pick" | "new" | "cheap" | "dear";

const KINDS: { id: Kind; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "digital", label: "ไฟล์ดิจิทัล" },
  { id: "service", label: "บริการ" },
];

const PRICES: { id: Price; label: string; fits: (baht: number) => boolean }[] = [
  { id: "all", label: "ทุกราคา", fits: () => true },
  { id: "low", label: "ไม่เกิน 500 บาท", fits: (b) => b <= 500 },
  { id: "mid", label: "501–1,000 บาท", fits: (b) => b > 500 && b <= 1000 },
  { id: "high", label: "มากกว่า 1,000 บาท", fits: (b) => b > 1000 },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "pick", label: "แนะนำ" },
  { id: "new", label: "มาใหม่" },
  { id: "cheap", label: "ราคาต่ำไปสูง" },
  { id: "dear", label: "ราคาสูงไปต่ำ" },
];

const oneOf = <T extends string>(list: { id: T }[], value: string | null, fallback: T): T =>
  list.find((x) => x.id === value)?.id ?? fallback;

/** Every word typed must appear somewhere on the product. */
function matches(text: string, query: string) {
  return query
    .normalize("NFC")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
}

const select =
  "w-full rounded-xl border border-line/15 bg-surface/[0.04] px-3 py-2.5 text-sm text-ink outline-none focus:border-cyan/60 focus:ring-2 focus:ring-cyan/20";

/** The shop's product list with search, filters and sorting. The first render
 *  is the full list, so it is all in the HTML for search engines. */
export default function ShopBrowser({ items }: { items: ShopItem[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [price, setPrice] = useState<Price>("all");
  const [sort, setSort] = useState<Sort>("pick");
  const input = useRef<HTMLInputElement>(null);
  const ready = useRef(false);
  const lastQs = useRef(""); // the query string this list last read or wrote

  // A shared link restores its search: ?q=…&kind=digital&price=low&sort=new
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQuery(p.get("q") ?? "");
    setKind(oneOf(KINDS, p.get("kind"), "all"));
    setPrice(oneOf(PRICES, p.get("price"), "all"));
    setSort(oneOf(SORTS, p.get("sort"), "pick"));
    lastQs.current = p.toString();
  }, []);

  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      return;
    }
    const p = new URLSearchParams();
    if (query.trim()) p.set("q", query.trim());
    if (kind !== "all") p.set("kind", kind);
    if (price !== "all") p.set("price", price);
    if (sort !== "pick") p.set("sort", sort);
    const qs = p.toString();
    lastQs.current = qs;
    // null, not history.state: Next only updates useSearchParams for the former.
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [query, kind, price, sort]);

  const clear = useCallback(() => {
    setQuery("");
    setKind("all");
    setPrice("all");
    setSort("pick");
  }, []);

  // The menu's plain /shop link was followed (not our own write): start over.
  const startOver = useCallback(() => {
    if (lastQs.current === "") return;
    lastQs.current = "";
    clear();
  }, [clear]);

  const fitsPrice = PRICES.find((x) => x.id === price)!.fits;
  const found = items.filter(
    (i) => matches(i.text, query) && fitsPrice(minorToMajor(i.price, i.currency))
  );
  // Counts answer "what do I get if I press this", given the other filters.
  const count = (id: Kind) => found.filter((i) => id === "all" || i.kind === id).length;
  const shown = found.filter((i) => kind === "all" || i.kind === kind);
  if (sort === "new") shown.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "cheap") shown.sort((a, b) => a.price - b.price);
  if (sort === "dear") shown.sort((a, b) => b.price - a.price);

  const filtered = query.trim() !== "" || kind !== "all" || price !== "all";
  const reset = () => {
    clear();
    input.current?.focus();
  };

  return (
    <div className="mt-10">
      <OnQueryCleared onClear={startOver} />
      <div role="search" className="glass !rounded-2xl p-4 sm:p-5">
        <label htmlFor="shop-q" className="sr-only">
          ค้นหาสินค้า
        </label>
        <div className="relative">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            ref={input}
            id="shop-q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="ค้นหาสินค้า เช่น วิดีโอ"
            autoComplete="off"
            className="w-full rounded-xl border border-line/15 bg-surface/[0.04] py-4 pl-12 pr-4 text-base text-ink outline-none placeholder:text-muted focus:border-cyan/60 focus:ring-2 focus:ring-cyan/20 sm:text-lg"
          />
        </div>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div
            role="group"
            aria-label="ประเภทสินค้า"
            className="grid grid-cols-3 gap-1 rounded-xl border border-line/10 p-1 sm:inline-grid sm:self-start lg:self-auto"
          >
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={kind === k.id}
                onClick={() => setKind(k.id)}
                className={`rounded-lg px-2 py-2.5 text-sm font-semibold transition-colors sm:px-5 ${
                  kind === k.id
                    ? "bg-cyan/15 text-cyan"
                    : "text-muted hover:bg-surface/[0.06] hover:text-ink"
                }`}
              >
                {k.label}{" "}
                <span className="block font-mono text-xs font-normal sm:inline">{count(k.id)}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 lg:w-96">
            <label className="block">
              <span className="mb-1.5 block text-xs text-muted">ช่วงราคา</span>
              <select
                value={price}
                onChange={(e) => setPrice(e.target.value as Price)}
                className={select}
              >
                {PRICES.map((x) => (
                  <option key={x.id} value={x.id} className="bg-space">
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-muted">เรียงตาม</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className={select}
              >
                {SORTS.map((x) => (
                  <option key={x.id} value={x.id} className="bg-space">
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="mt-5 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted">
          พบ <span className="font-semibold text-ink">{shown.length}</span> จาก {items.length} รายการ
        </p>
        {filtered && (
          <button type="button" onClick={reset} className="text-sm text-cyan hover:underline">
            ล้างตัวกรอง ✕
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="glass mt-3 !rounded-2xl p-10 text-center">
          <p className="font-semibold text-ink">ไม่พบสินค้าที่ตรงกับที่เลือก</p>
          <p className="mt-1 text-sm text-muted">ลองใช้คำที่สั้นลง หรือเปลี่ยนประเภทและช่วงราคา</p>
          <button type="button" onClick={reset} className="btn-ghost mt-5">
            ดูสินค้าทั้งหมด
          </button>
        </div>
      ) : (
        <ul className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
            <li key={i.id}>
              <ProductCard product={i} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
