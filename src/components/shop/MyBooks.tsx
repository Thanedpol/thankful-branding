"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "@/components/SmartImage";
import { useApp } from "@/components/providers/AppProvider";
import { createClient } from "@/lib/supabase/client";
import type { MyOrder } from "@/app/api/account/orders/route";

type State =
  | { kind: "loading" }
  | { kind: "login" }
  | { kind: "error" }
  | { kind: "deleted" }
  | { kind: "ready"; email: string; orders: MyOrder[] };

const DATE_LOCALE = { th: "th-TH", en: "en-GB", zh: "zh-CN" } as const;

/** Everything bought with the logged-in email, with a download button each. */
export default function MyBooks() {
  const { t, locale } = useApp();
  const router = useRouter();
  const fileError = useSearchParams().get("error") === "file";
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/account/orders", { cache: "no-store" });
      if (res.status === 401) return setState({ kind: "login" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { email: string; orders: MyOrder[] };
      setState({ kind: "ready", ...data });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <h1 className="font-display text-4xl font-bold">{t("books.title")}</h1>

      {state.kind === "loading" && (
        <p role="status" className="mt-6 text-muted">
          {t("books.loading")}
        </p>
      )}

      {state.kind === "login" && (
        <div className="glass mt-8 p-8">
          <p className="leading-relaxed text-ink">{t("books.loginBody")}</p>
          <Link href="/login?redirect=/my-books" className="btn-neon mt-6">
            {t("nav.login")}
          </Link>
        </div>
      )}

      {state.kind === "error" && (
        <div className="glass mt-8 p-8">
          <p className="text-ink">{t("books.error")}</p>
          <button onClick={load} className="btn-ghost mt-6">
            {t("books.retry")}
          </button>
        </div>
      )}

      {state.kind === "deleted" && (
        <div className="glass mt-8 p-8">
          <p role="status" className="text-ink">
            {t("account.deleted")}
          </p>
          <Link href="/" className="btn-ghost mt-6">
            Thankful
          </Link>
        </div>
      )}

      {state.kind === "ready" && (
        <>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="break-all">{state.email}</span>
            <button onClick={signOut} className="text-cyan hover:underline">
              {t("nav.logout")}
            </button>
          </p>

          {fileError && (
            <p role="alert" className="mt-6 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-400">
              {t("books.fileError")}
            </p>
          )}

          {state.orders.length === 0 ? (
            <div className="glass mt-8 p-8">
              <h2 className="font-display text-xl font-bold">{t("books.emptyTitle")}</h2>
              <p className="mt-2 leading-relaxed text-muted">{t("books.emptyBody")}</p>
              <Link href="/shop" className="btn-neon mt-6">
                {t("books.toShop")}
              </Link>
            </div>
          ) : (
            <ul className="mt-8 space-y-4">
              {state.orders.map((o) => (
                <li key={o.id} className="glass flex flex-wrap items-center gap-5 p-5">
                  <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg bg-surface/5 sm:w-44">
                    {o.cover && (
                      <Image src={o.cover} alt="" fill className="object-cover" sizes="(max-width: 640px) 100vw, 176px" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 basis-56">
                    <h2 className="font-display text-lg font-bold leading-snug">{o.title}</h2>
                    <p className="mt-1.5 text-sm text-muted">
                      {o.orderNo}
                      {o.paidAt &&
                        ` · ${new Date(o.paidAt).toLocaleDateString(DATE_LOCALE[locale], {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Bangkok",
                        })}`}
                    </p>
                  </div>
                  {o.hasFile ? (
                    // A plain link: the route answers with the file itself.
                    <a href={`/api/account/download/${o.id}`} className="btn-neon w-full text-center sm:w-auto">
                      {t("books.download")}
                    </a>
                  ) : (
                    <p className="text-sm text-muted">
                      {t(o.kind === "service" ? "books.service" : "books.noFile")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          <AccountData onDeleted={() => setState({ kind: "deleted" })} />
        </>
      )}
    </>
  );
}

/** A copy of the member's data, and deleting the account (PDPA rights). */
function AccountData({ onDeleted }: { onDeleted: () => void }) {
  const { t } = useApp();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    setBusy(true);
    setFailed(false);
    const ok = await fetch("/api/account", { method: "DELETE" })
      .then((r) => r.ok)
      .catch(() => false);
    if (!ok) {
      setFailed(true);
      setBusy(false);
      return;
    }
    // The account is gone, so only this browser's copy of the login is left.
    await createClient().auth.signOut({ scope: "local" });
    onDeleted();
  }

  return (
    <section className="mt-16 border-t border-line/10 pt-8">
      <h2 className="font-display text-xl font-bold">{t("account.title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {t("account.body")}{" "}
        <Link href="/privacy" className="text-cyan underline underline-offset-2">
          {t("legal.privacy")}
        </Link>
      </p>

      {asking ? (
        <div className="mt-5 rounded-lg border border-red-400/30 p-5">
          <p className="text-sm leading-relaxed text-ink">{t("account.deleteAsk")}</p>
          {failed && (
            <p role="alert" className="mt-3 text-sm text-red-400">
              {t("account.deleteFailed")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => setAsking(false)} disabled={busy} className="btn-ghost">
              {t("account.cancel")}
            </button>
            <button
              onClick={remove}
              disabled={busy}
              className="rounded-lg border border-red-400/50 px-5 py-2.5 text-sm text-red-400 hover:bg-red-400/10 disabled:opacity-60"
            >
              {t("account.deleteYes")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <a href="/api/account" className="text-cyan hover:underline">
            {t("account.export")}
          </a>
          <button onClick={() => setAsking(true)} className="text-red-400 hover:underline">
            {t("account.delete")}
          </button>
        </div>
      )}
    </section>
  );
}
