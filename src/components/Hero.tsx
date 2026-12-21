"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import EarthPlaceholder from "./space/EarthPlaceholder";
import { canDrawOnCpu, useAfterLoad, useGpu } from "./space/useHero3D";
import { useT } from "@/components/providers/AppProvider";
import { YT_CHANNEL_URL } from "@/lib/youtube";
import type { SiteProfile } from "@/lib/types";

const PILLARS = ["AI", "SCIENCE", "BUSINESS", "TECHNOLOGY"];

// three.js only runs in the browser and is heavy; load it after the copy so
// the headline paints first, with a glowing placeholder in its place.
function EarthLoading() {
  return (
    <div className="relative aspect-square w-full">
      <EarthPlaceholder />
    </div>
  );
}
const EarthScene = dynamic(() => import("./space/EarthScene"), { ssr: false, loading: EarthLoading });

// The brand mascot shares the same three.js chunk; it is purely decorative, so
// it waits until the page has finished loading, and nothing is shown meanwhile.
const MascotScene = dynamic(() => import("./space/MascotScene"), { ssr: false });

/**
 * Space-themed hero: a 3D Earth in golden orbits and the curve of the planet
 * glowing along the bottom edge. The starfield itself is the page-wide
 * SpaceBackdrop, so the hero is transparent and the sky runs on unbroken
 * into the sections below.
 */
export default function Hero({ profile }: { profile: SiteProfile | null }) {
  const t = useT();
  const gpu = useGpu();
  const loaded = useAfterLoad();
  // No graphics card: still pictures, with a button for those who want the 3D
  // anyway. Not remembered, so the page always opens fast.
  const [force3D, setForce3D] = useState(false);
  const [offer3D, setOffer3D] = useState(false);
  useEffect(() => setOffer3D(gpu === "no" && canDrawOnCpu()), [gpu]);
  const still = gpu === "no" && !force3D;
  const live = gpu === "yes" || force3D;
  const name = profile?.name ?? "Thank Thanedpol";

  return (
    <section className="relative isolate flex min-h-screen items-center overflow-hidden pb-24 pt-28 text-ink md:pt-24">
      {/* a far galaxy, turning very slowly — squashed on the outer box so the
          spin on the inner one doesn't overwrite the tilt */}
      <div
        aria-hidden
        className="hero-galaxy pointer-events-none absolute right-[3%] top-[14%] -z-10 hidden aspect-square w-[11vw] max-w-[170px] opacity-80 md:block"
        style={{ transform: "scaleY(0.55) rotate(-20deg)" }}
      >
        <div
          className="space-spin h-full w-full rounded-full"
          style={{
            ["--dur" as string]: "160s",
            background:
              "radial-gradient(circle, #fff 0%, #ffd8f0 6%, rgba(220,120,255,0.55) 16%, transparent 34%)," +
              "conic-gradient(from 0deg, transparent 0deg, rgba(190,120,255,0.55) 40deg, transparent 90deg, rgba(120,150,255,0.45) 200deg, transparent 250deg)",
            filter: "blur(2px)",
          }}
        />
      </div>

      {/* the curve of the planet along the bottom, with a sunrise on its rim */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[46%]">
        <div
          className="absolute left-[-35%] top-[38%] h-[220%] w-[150%] rounded-[50%]"
          // the curve of the planet at night, a bright haze horizon by day
          style={{ background: "var(--horizon-bg)", boxShadow: "var(--horizon-glow)" }}
        />
        <div
          className="space-flare absolute left-[38%] top-[38%] h-40 -translate-x-1/2 -translate-y-1/2 w-[34rem] max-w-[70vw] rounded-full"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(255,240,210,0.95) 0%, rgba(255,190,90,0.55) 12%, rgba(255,150,60,0.18) 35%, transparent 65%)",
            filter: "blur(1px)",
          }}
        />
      </div>

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-6 px-6 md:grid-cols-[1.05fr_1fr] md:gap-4">
        {/* copy — on a feathered dark plate so it never sinks into the stars */}
        <div className="relative order-2 md:order-1">
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-10 -inset-y-12 -z-10 rounded-[3rem]"
            style={{ background: "var(--hero-plate)" }}
          />
          {/* Not <p>: a one-word label, and the first paragraph of the page
              should be the tagline that actually says something. */}
          <div className="space-rise text-gold font-mono text-xs uppercase tracking-[0.55em] sm:text-sm">
            Thankful
          </div>

          <h1
            className="space-rise mt-5 font-display font-bold leading-[1.02] tracking-tight"
            style={{ animationDelay: "0.08s" }}
          >
            <span className="block text-[2.6rem] text-ink drop-shadow-[0_0_24px_rgba(120,180,255,0.35)] sm:text-6xl lg:text-7xl">
              BEYOND AI<span className="text-gold">.</span>
            </span>
            <span className="hero-gold-text mt-1 block text-[2.15rem] sm:text-5xl lg:text-[4rem]">
              EXPLORE THE UNIVERSE.
            </span>
            <span className="sr-only"> — {name}</span>
          </h1>

          <div
            className="space-rise mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.42em] text-ink/85 sm:text-sm"
            style={{ animationDelay: "0.16s" }}
          >
            {PILLARS.map((p, i) => (
              <span key={p} className="flex items-center gap-3">
                {i > 0 && <span className="text-ink/50">•</span>}
                {p}
              </span>
            ))}
          </div>

          <p
            className="space-rise mt-5 max-w-xl text-sm leading-relaxed text-ink/75 sm:text-base"
            style={{ animationDelay: "0.22s" }}
          >
            {t("hero.tagline")}
          </p>

          <div className="space-rise mt-9 flex flex-wrap items-center gap-4" style={{ animationDelay: "0.3s" }}>
            <Link
              href="/blog"
              className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#1f6bff] to-[#3c8dff] py-2.5 pl-2.5 pr-7 font-semibold text-white shadow-[0_0_28px_rgba(50,130,255,0.55)] transition-shadow hover:shadow-[0_0_40px_rgba(70,150,255,0.8)]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-white/10 transition-transform group-hover:translate-x-0.5">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                  <path d="M7 17 17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              {t("hero.explore")}
            </Link>
            <a
              href={YT_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-full border border-ink/20 bg-white/85 px-6 py-3.5 font-semibold text-ink backdrop-blur-md transition-colors hover:border-ink/40 dark:border-white/70 dark:bg-[#050a18]/80 dark:text-white dark:hover:border-white dark:hover:bg-[#0b1530]/90"
            >
              <span className="flex h-5 w-7 items-center justify-center rounded-md bg-[#ff0033]">
                <svg viewBox="0 0 24 24" className="ml-0.5 h-3 w-3 fill-white" aria-hidden>
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
              {t("hero.youtube")}
            </a>
          </div>
        </div>

        {/* the solar system — still pictures of the same scenes where there is
            no graphics card to draw them, which also skips the three.js download */}
        <div className="relative order-1 mx-auto w-[min(92vw,440px)] md:order-2 md:w-full md:max-w-[680px]">
          {gpu === "checking" && <EarthLoading />}
          {live && (
            // Its own layer: Thankie walks round the globe, over this one and under it.
            <div className="relative z-[5]">
              <EarthScene lite={force3D} />
            </div>
          )}
          {live && loaded && <MascotScene lite={force3D} />}
          {still && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/space/earth-still.webp" alt="" width={1038} height={1038} className="aspect-square w-full" />
          )}
          {/* the still Thankie stands at the lower left of the globe */}
          {still && (
            <div className="absolute -left-[6%] top-[34%] z-10 w-[42%] md:top-[40%] md:w-[36%]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/space/thankie-still.webp"
                alt="Thankie มาสคอตของ Thankful"
                width={373}
                height={498}
                className="aspect-[3/4] w-full"
              />
            </div>
          )}
          {offer3D && (
            <div className="relative z-20 mt-3 text-center">
              <button
                type="button"
                onClick={() => setForce3D((v) => !v)}
                className="rounded-full border border-white/20 bg-[#050a18]/85 px-4 py-2 text-sm text-white/90 transition-colors hover:border-[#f5c45e]/70 hover:text-[#ffd77a]"
              >
                {force3D ? t("hero.stopGlobe") : t("hero.playGlobe")}
              </button>
              {!force3D && <p className="mt-2 text-xs text-ink/70">{t("hero.playGlobeNote")}</p>}
            </div>
          )}
        </div>
      </div>

    </section>
  );
}
