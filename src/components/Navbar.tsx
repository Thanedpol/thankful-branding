"use client";

import Link from "next/link";
import Image from "@/components/SmartImage";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProvider";
import { YT_SUBSCRIBE_URL } from "@/lib/youtube";
import { ThemeToggle, LanguageSwitcher } from "@/components/Controls";

type NavLink = { href: string; key: string; sub?: { href: string; key: string }[] };

const LINKS: NavLink[] = [
  { href: "/#youtube", key: "nav.youtube" },
  {
    href: "/#about",
    key: "nav.aboutMenu",
    sub: [
      { href: "/#about", key: "nav.aboutMe" },
      { href: "/press-kit", key: "nav.pressKit" },
    ],
  },
  { href: "/#portfolio", key: "nav.portfolio" },
  { href: "/sponsor", key: "nav.hire" },
  { href: "/ai", key: "nav.blog", sub: [{ href: "/ai", key: "blog.cat.ai" }, { href: "/data-and-marketing", key: "nav.dataMarketing" }] },
  { href: "/ai-tools", key: "nav.aiTools", sub: [{ href: "/websites", key: "nav.websites" }] },
  { href: "/shop", key: "nav.shop" },
];

/** The small triangle that opens a menu item's submenu. */
function SubToggle({
  open,
  onToggle,
  controls,
  label,
  className = "",
}: {
  open: boolean;
  onToggle: (e: React.MouseEvent) => void;
  controls: string;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      aria-label={label}
      title={label}
      className={`flex items-center justify-center rounded transition-colors hover:text-cyan ${
        open ? "text-cyan" : "text-muted"
      } ${className}`}
    >
      <svg
        viewBox="0 0 10 6"
        width="10"
        height="6"
        fill="currentColor"
        aria-hidden
        className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
      >
        <path d="M0 0h10L5 6z" />
      </svg>
    </button>
  );
}

function SubscribeButton({ className = "", label }: { className?: string; label: string }) {
  return (
    <a
      href={YT_SUBSCRIBE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#ff0033] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(255,0,51,0.35)] transition-transform hover:scale-[1.04] ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
      </svg>
      {label}
    </a>
  );
}

export default function Navbar() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useApp();
  const [email, setEmail] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [subOpen, setSubOpen] = useState<string | null>(null); // href of the open submenu
  const [logoOk, setLogoOk] = useState(true);
  const desktopMenu = useRef<HTMLDivElement>(null);
  const hovering = useRef(false); // a mouse is on a menu item that has a submenu

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setEmail(session?.user?.email ?? null)
    );
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!subOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSubOpen(null);
    // A touch outside the desktop menu closes it; a mouse closes it by leaving.
    const onDown = (e: PointerEvent) => {
      const menu = desktopMenu.current;
      if (menu?.offsetParent && !menu.contains(e.target as Node)) setSubOpen(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [subOpen]);

  const toggleSub = (href: string) => setSubOpen((cur) => (cur === href ? null : href));

  async function signOut() {
    await supabase.auth.signOut();
    setEmail(null);
    router.refresh();
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b bg-space-light transition-shadow duration-300 ${
        scrolled
          ? "border-line/10 shadow-lg shadow-black/30"
          : "border-line/[0.06]"
      }`}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="group flex items-center gap-2.5">
          {/* Round brand mark. If the file is missing the wordmark stands alone
              rather than rendering a broken image. */}
          {logoOk && (
            <Image
              src="/thankful-logo.png"
              alt="Thankful"
              width={36}
              height={36}
              priority
              onError={() => setLogoOk(false)}
              className="h-9 w-9 shrink-0 rounded-full ring-1 ring-line/15 transition-transform duration-300 group-hover:scale-105"
            />
          )}
          <span className="font-display text-lg font-bold tracking-tight text-gradient">
            Thankful
          </span>
        </Link>

        <div ref={desktopMenu} className="hidden items-center gap-4 xl:gap-6 lg:flex">
          {LINKS.map((l) => (
            <div
              key={l.href}
              className="relative flex items-center"
              // Pointing at the item opens its submenu, moving away closes it.
              onPointerEnter={(e) => {
                if (!l.sub || e.pointerType !== "mouse") return;
                hovering.current = true;
                setSubOpen(l.href);
              }}
              onPointerLeave={(e) => {
                if (!l.sub || e.pointerType !== "mouse") return;
                hovering.current = false;
                setSubOpen(null);
              }}
              // Tabbing past the last link closes it too.
              onBlur={(e) => {
                if (l.sub && !hovering.current && !e.currentTarget.contains(e.relatedTarget)) setSubOpen(null);
              }}
            >
              <Link
                href={l.href}
                className="whitespace-nowrap font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-cyan"
              >
                {t(l.key)}
              </Link>
              {l.sub && (
                <SubToggle
                  open={subOpen === l.href}
                  // With a mouse the submenu is already open by now, so a click
                  // on the triangle must not shut it. Keyboard clicks have detail 0.
                  onToggle={(e) => {
                    if (hovering.current && e.detail > 0) setSubOpen(l.href);
                    else toggleSub(l.href);
                  }}
                  controls="nav-sub-desktop"
                  label={`${t("nav.more")} ${t(l.key)}`}
                  className="-my-1 -mr-1.5 h-7 w-6"
                />
              )}
              {l.sub && subOpen === l.href && (
                // The padding bridges the gap, so the mouse can cross to the links.
                <div id="nav-sub-desktop" className="absolute left-0 top-full z-50 pt-3">
                  <div className="min-w-[9rem] overflow-hidden rounded-lg border border-line/10 bg-space-light shadow-lg shadow-black/30">
                    {l.sub.map((c) => (
                      <Link
                        key={c.href}
                        href={c.href}
                        onClick={() => setSubOpen(null)}
                        className="block whitespace-nowrap px-4 py-3 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:bg-surface/[0.06] hover:text-cyan"
                      >
                        {t(c.key)}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          <SubscribeButton label={t("yt.subscribe")} className="hidden xl:inline-flex" />
          <LanguageSwitcher />
          <ThemeToggle />
          {email ? (
            // Logging out is on the page itself; the bar has no room for both.
            <Link href="/my-books" className="btn-neon !px-4 !py-2 text-xs">
              {t("nav.myBooks")}
            </Link>
          ) : (
            <Link href="/login" className="btn-neon !px-4 !py-2 text-xs">
              {t("nav.login")}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSwitcher />
          <ThemeToggle />
          <button
            onClick={() => setOpen((v) => !v)}
            className="text-cyan"
            aria-label="Toggle menu"
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </nav>

      {open && (
        <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain border-t border-line/[0.06] bg-space-light px-6 py-4 lg:hidden">
          <div className="flex flex-col gap-4">
            <SubscribeButton label={t("yt.subscribe")} className="self-start" />
            {LINKS.map((l) => (
              <div key={l.href}>
                <div className="flex items-center">
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="font-mono text-sm uppercase tracking-wider text-muted hover:text-cyan"
                  >
                    {t(l.key)}
                  </Link>
                  {l.sub && (
                    <SubToggle
                      open={subOpen === l.href}
                      onToggle={() => toggleSub(l.href)}
                      controls="nav-sub-mobile"
                      label={`${t("nav.more")} ${t(l.key)}`}
                      className="-my-3 h-11 w-11"
                    />
                  )}
                </div>
                {l.sub && subOpen === l.href && (
                  <div id="nav-sub-mobile" className="mt-3 flex flex-col gap-3 border-l border-line/15 pl-4">
                    {l.sub.map((c) => (
                      <Link
                        key={c.href}
                        href={c.href}
                        onClick={() => {
                          setOpen(false);
                          setSubOpen(null);
                        }}
                        className="font-mono text-sm uppercase tracking-wider text-muted hover:text-cyan"
                      >
                        {t(c.key)}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {email ? (
              <>
                <Link
                  href="/my-books"
                  onClick={() => setOpen(false)}
                  className="btn-neon mt-2 text-xs"
                >
                  {t("nav.myBooks")}
                </Link>
                <button onClick={signOut} className="btn-ghost text-xs">
                  {t("nav.logout")}
                </button>
              </>
            ) : (
              <Link href="/login" className="btn-neon mt-2 text-xs">
                {t("nav.login")}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
