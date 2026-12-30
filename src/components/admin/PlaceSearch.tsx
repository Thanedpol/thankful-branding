"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Pick a place on the globe: type part of its Thai or English name, or open the
 * whole list with the arrow button. Places with readers come first.
 */
export interface Place {
  name: string;
  also: string; // other names that should find it
  fill: string;
  note: string;
  views: number;
}

/** Lower case, without accents on Latin letters: "Côte" is found by "cote". Thai marks stay. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const thai = new Intl.Collator("th");

function search(places: Place[], typed: string): number[] {
  const q = plain(typed);
  const found: { i: number; rank: number }[] = [];
  places.forEach((p, i) => {
    const name = plain(p.name);
    const also = plain(p.also);
    if (!q || name.startsWith(q)) found.push({ i, rank: 0 });
    else if (` ${also}`.includes(` ${q}`)) found.push({ i, rank: 1 });
    else if (name.includes(q) || also.includes(q)) found.push({ i, rank: 2 });
  });
  return found
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        places[b.i].views - places[a.i].views ||
        places[a.i].note.length - places[b.i].note.length ||
        thai.compare(places[a.i].name, places[b.i].name)
    )
    .map((f) => f.i);
}

export default function PlaceSearch({
  places,
  value,
  onPick,
}: {
  places: Place[];
  /** Name of the place shown now, or "" for none. */
  value: string;
  onPick: (index: number) => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null); // null: nothing typed since the last pick
  const [active, setActive] = useState(0);
  const found = open ? search(places, typed ?? "") : [];

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  // Scrolls the list only, never the page.
  useEffect(() => {
    const list = options.current;
    const row = list?.children[active] as HTMLElement | undefined;
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [active, open]);

  const close = () => {
    setOpen(false);
    setTyped(null);
    setActive(0);
  };
  const pick = (i: number | undefined) => {
    if (i === undefined) return;
    onPick(i);
    close();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => Math.min(Math.max(a + step, 0), found.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open) pick(found[active]);
    } else if (e.key === "Escape") close();
  };

  return (
    <div
      ref={box}
      className="relative w-full sm:w-72"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <input
        type="text"
        role="combobox"
        aria-label="ค้นหาประเทศหรือจังหวัด"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && found.length ? `${id}-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="ค้นหาประเทศหรือจังหวัด"
        disabled={!places.length}
        value={typed ?? value}
        onFocus={(e) => {
          e.target.select();
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setTyped(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className="w-full rounded-lg border border-line/10 bg-transparent py-2 pl-3 pr-10 text-base outline-none transition-colors placeholder:text-muted focus:border-cyan/60 sm:py-1.5 sm:text-sm"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="เปิดรายชื่อทั้งหมด"
        disabled={!places.length}
        onClick={() => (open ? close() : setOpen(true))}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted transition-colors hover:text-cyan"
      >
        <svg viewBox="0 0 12 12" className={`h-3 w-3 transition-transform ${open ? "" : "rotate-180"}`} aria-hidden>
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-1 w-full overflow-hidden rounded-lg border border-line/10 bg-space-light shadow-xl">
          <ul ref={options} id={`${id}-list`} role="listbox" aria-label="ประเทศและจังหวัด" className="relative max-h-64 overflow-y-auto overscroll-contain py-1">
            {found.map((i, n) => (
              <li
                key={i}
                id={`${id}-${n}`}
                role="option"
                aria-selected={n === active}
                onPointerMove={() => setActive(n)}
                onClick={() => pick(i)}
                className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm ${n === active ? "bg-cyan/10" : ""}`}
              >
                <span className="h-3 w-3 shrink-0 rounded-sm border border-line/20" style={{ backgroundColor: places[i].fill }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  {places[i].name}
                  {places[i].note && <span className="ml-1.5 text-xs text-muted">{places[i].note}</span>}
                </span>
                {places[i].views > 0 && <span className="tabular-nums">{places[i].views.toLocaleString("en-US")}</span>}
              </li>
            ))}
          </ul>
          {!found.length && <p className="px-3 pb-3 pt-1 text-sm text-muted">ไม่พบบนแผนที่นี้ ลองพิมพ์ชื่อภาษาไทยหรืออังกฤษ</p>}
        </div>
      )}
    </div>
  );
}
