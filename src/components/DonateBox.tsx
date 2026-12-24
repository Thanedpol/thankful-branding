"use client";

import Image from "@/components/SmartImage";
import { useT } from "@/components/providers/AppProvider";

/**
 * Donate box for the side rail of blog posts and the blog list: a static PromptPay (Thai QR) image.
 * Money goes straight from the reader's bank app to the owner's account, so
 * there is no payment code here. "Save" is for phone readers, who cannot scan
 * their own screen: they save the picture and open it in their bank app.
 */
export default function DonateBox({ list = false }: { list?: boolean }) {
  const t = useT();
  return (
    <section className="glass overflow-hidden" aria-labelledby="donate-heading">
      <div className="flex items-center gap-2.5 border-b border-line/[0.08] px-5 py-4">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-cyan"
          aria-hidden
        >
          <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
        </svg>
        <h2
          id="donate-heading"
          className="text-gradient font-mono text-sm font-bold uppercase tracking-[0.2em]"
        >
          {t("blog.donate.title")}
        </h2>
      </div>

      <div className="px-5 py-5">
        <p className="text-sm leading-relaxed text-muted">{t(list ? "blog.donate.bodyList" : "blog.donate.body")}</p>

        <div className="mx-auto mt-4 max-w-[240px] overflow-hidden rounded-xl bg-white p-2">
          <Image
            src="/donate/promptpay-qr.png"
            alt={t("blog.donate.alt")}
            width={500}
            height={615}
            className="h-auto w-full"
            sizes="240px"
          />
        </div>

        <p className="mt-3 text-center font-mono text-[11px] text-muted">
          {t("blog.donate.scan")}
        </p>

        <a
          href="/donate/promptpay-qr.png"
          download="thankful-promptpay-qr.png"
          className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-cyan/30 px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/[0.06]"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />
          </svg>
          {t("blog.donate.save")}
        </a>
      </div>
    </section>
  );
}
