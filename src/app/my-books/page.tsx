import type { Metadata } from "next";
import { Suspense } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MyBooks from "@/components/shop/MyBooks";

export const metadata: Metadata = {
  title: "หนังสือของฉัน — Thank Thanedpol",
  robots: { index: false, follow: false },
};

export default function MyBooksPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen pt-32">
        <div className="mx-auto max-w-3xl px-6 pb-24">
          <Suspense>
            <MyBooks />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
