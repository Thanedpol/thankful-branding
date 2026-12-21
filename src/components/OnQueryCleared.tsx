"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function Watch({ onClear }: { onClear: () => void }) {
  const empty = useSearchParams().toString() === "";
  useEffect(() => {
    if (empty) onClear();
  }, [empty, onClear]);
  return null;
}

/** Calls `onClear` when the address loses its query string, e.g. a click on the
 *  page's own menu link while on ?page=4. Kept apart, inside <Suspense>,
 *  because useSearchParams opts its subtree out of static rendering. */
export default function OnQueryCleared({ onClear }: { onClear: () => void }) {
  return (
    <Suspense fallback={null}>
      <Watch onClear={onClear} />
    </Suspense>
  );
}
