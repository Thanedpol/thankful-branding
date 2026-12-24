"use client";

import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";

/**
 * next/image with a fallback: when the optimizer refuses a picture (Vercel
 * answers 402 once the monthly quota is used up), show the original file
 * instead of a broken image. The caller's onError runs only if that fails too.
 */
export default function SmartImage({ onError, unoptimized, ...props }: ImageProps) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);
  const direct = unoptimized || failedSrc === props.src;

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
