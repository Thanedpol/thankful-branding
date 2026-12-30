"use client";

import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";

/** Only the site's own files and uploads are shrunk; next.config.mjs allows no other host. */
const OWN_UPLOADS = "https://izbuvhonlucynhzsrhfd.supabase.co/storage/v1/object/public/";
const isOwn = (src: ImageProps["src"]) =>
  typeof src !== "string" || /^\/(?!\/)/.test(src) || src.startsWith(OWN_UPLOADS);

/**
 * next/image with a fallback: when the optimizer refuses a picture (Vercel
 * answers 402 once the monthly quota is used up), show the original file
 * instead of a broken image. The caller's onError runs only if that fails too.
 */
export default function SmartImage({ onError, unoptimized, ...props }: ImageProps) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);
  const direct = unoptimized || !isOwn(props.src) || failedSrc === props.src;

  return (
    <NextImage
      {...props}
      unoptimized={direct}
      onError={(e) => {
        if (direct) onError?.(e);
        else setFailedSrc(props.src);
      }}
    />
  );
}
