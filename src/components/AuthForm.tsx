"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/demo-data";
import { safeNext } from "@/lib/safe-next";
import { useT } from "@/components/providers/AppProvider";

/** Supabase answers in English; these are the ones a visitor can act on. */
function errorKey(message: string): string {
  if (/invalid login/i.test(message)) return "auth.badLogin";
  if (/not confirmed/i.test(message)) return "auth.unconfirmed";
  if (/already registered/i.test(message)) return "auth.exists";
  if (/rate limit|too many|security purposes/i.test(message)) return "auth.tooMany";
  return "auth.failed";
}

export default function AuthForm({
  mode,
  google,
}: {
  mode: "login" | "register";
  /** Google sign-in is switched on (see lib/google-login.ts). */
  google: boolean;
}) {
  const supabase = createClient();
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeNext(params.get("redirect"), "/my-books");
  const login = mode === "login";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "auth.failed" : null);
  const [notice, setNotice] = useState<string | null>(null);

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirect)}`;

  async function withGoogle() {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // Always show the account list: the books belong to the email used to buy,
      // which may not be the one this browser is signed in to.
      options: { redirectTo: callbackUrl(), queryParams: { prompt: "select_account" } },
    });
    // On success the browser is already leaving for Google.
    if (error) {
      setError("auth.failed");
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      setError("auth.failed");
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);

    if (login) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(errorKey(error.message));
      } else {
        router.push(redirect);
        router.refresh();
      }
    } else {
      // Self-registration → always a 'member' (enforced by DB trigger + RLS).
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: callbackUrl() },
      });
      if (error) {
        setError(errorKey(error.message));
      } else if (data.session) {
        router.push(redirect);
        router.refresh();
      } else {
        // Email confirmation is on: no session until the link is opened.
        setNotice("auth.checkInbox");
      }
    }
    setLoading(false);
  }

  const field =
    "w-full rounded-lg border border-line/10 bg-surface/[0.03] px-4 py-3 font-body text-ink placeholder:text-ink/30 outline-none transition-colors focus:border-cyan/50 focus:shadow-glow-cyan";
  const other = `${login ? "/register" : "/login"}?redirect=${encodeURIComponent(redirect)}`;

  return (
    <div className="glass relative w-full max-w-md overflow-hidden p-8">
      <div className="absolute inset-0 bg-radial-fade" />
      <div className="relative">
        <h1 className="font-display text-2xl font-bold">
          {t(login ? "auth.loginTitle" : "auth.registerTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t("auth.intro")}</p>
        {/* Said before anything is collected, as the PDPA requires. */}
        <p className="mt-3 text-xs leading-relaxed text-muted">{t("auth.dataUse")}</p>

        {google && (
          <>
            <button
              type="button"
              onClick={withGoogle}
              disabled={loading}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-3 text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-[#f2f2f2] disabled:opacity-60"
            >
              <GoogleMark />
              {t("auth.google")}
            </button>
            <p className="mt-6 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line/10 after:h-px after:flex-1 after:bg-line/10">
              {t("auth.orEmail")}
            </p>
          </>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted">{t("auth.email")}</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted">{t("auth.password")}</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={login ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm leading-relaxed text-red-400">
              {t(error)}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm leading-relaxed text-cyan">
              {t(notice)}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-neon w-full disabled:opacity-60">
            {t(login ? "nav.login" : "auth.registerBtn")}
          </button>
        </form>

        {(google || !login) && (
          <p className="mt-4 text-center text-xs leading-relaxed text-muted">
            {t(login ? "legal.loginAccept" : "legal.signupAccept")}{" "}
            <Link href="/terms" className="text-cyan underline underline-offset-2">
              {t("legal.terms")}
            </Link>{" "}
            {t("legal.signupAnd")}{" "}
            <Link href="/privacy" className="text-cyan underline underline-offset-2">
              {t("legal.privacy")}
            </Link>
          </p>
        )}

        <p className="mt-6 text-center text-sm text-muted">
          {t(login ? "auth.noAccount" : "auth.haveAccount")}{" "}
          <Link href={other} className="text-cyan hover:underline">
            {t(login ? "auth.registerBtn" : "nav.login")}
          </Link>
        </p>
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
