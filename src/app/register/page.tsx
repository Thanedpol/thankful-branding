import { Suspense } from "react";
import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import { isGoogleLoginOn } from "@/lib/google-login";

export const metadata = { title: "สมัครสมาชิก — Thank Thanedpol" };

export default async function RegisterPage() {
  const google = await isGoogleLoginOn();
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-20">
      <div className="absolute inset-0 bg-grid-faint bg-grid opacity-50" />
      <div className="absolute inset-0 bg-radial-fade" />
      <Link
        href="/"
        className="absolute left-6 top-6 font-mono text-xs uppercase tracking-wider text-muted hover:text-cyan"
      >
        ← Thankful
      </Link>
      <Suspense>
        <AuthForm mode="register" google={google} />
      </Suspense>
    </main>
  );
}
