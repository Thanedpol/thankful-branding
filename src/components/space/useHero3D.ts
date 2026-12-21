"use client";

import { useEffect, useState } from "react";

/** "checking" until the browser has been asked; the server always renders that. */
export type Gpu = "checking" | "yes" | "no";

let cached: Gpu | null = null;

/**
 * Can this browser draw WebGL on a real graphics card? With hardware
 * acceleration off, WebGL still "works" but the CPU paints every pixel, and the
 * 3D hero drags the whole page down with it. `failIfMajorPerformanceCaveat`
 * makes the browser refuse a context in exactly that case.
 *
 * A "no" also marks <html data-gpu="none">, which stills the sky's CSS
 * animations: any one of them forces the CPU to repaint the whole screen.
 */
export function detectGpu(): Gpu {
  if (cached) return cached;
  try {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    // Browsers cap live contexts, so hand this one straight back.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    cached = gl ? "yes" : "no";
  } catch {
    cached = "no";
  }
  if (cached === "no") document.documentElement.dataset.gpu = "none";
  return cached;
}

export function useGpu(): Gpu {
  const [gpu, setGpu] = useState<Gpu>("checking");
  useEffect(() => setGpu(detectGpu()), []);
  return gpu;
}

/** Can the browser draw WebGL at all, even slowly on the CPU? */
export function canDrawOnCpu(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** True once the page has finished loading and the browser has a quiet moment. */
export function useAfterLoad(): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    let idle = 0;
    let timer = 0;
    const go = () => setDone(true);
    const queue = () => {
      // Safari has no requestIdleCallback.
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(go, { timeout: 3000 });
      else timer = (window as Window).setTimeout(go, 400);
    };
    if (document.readyState === "complete") queue();
    else window.addEventListener("load", queue, { once: true });
    return () => {
      window.removeEventListener("load", queue);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, []);
  return done;
}
