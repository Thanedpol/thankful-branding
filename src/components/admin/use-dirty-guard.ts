"use client";

import { useCallback, useEffect, useState } from "react";

const DISCARD_MSG = "มีการแก้ไขที่ยังไม่ได้บันทึก — ปิดหน้านี้และทิ้งการแก้ไขทั้งหมดใช่ไหม?";

/**
 * Stops a stray click from throwing away an editor's unsaved work.
 *
 * An editor counts as edited once the author types, picks, ticks or uploads
 * anything inside the form (input/change events bubble up from fields, from
 * file pickers and from the rich-text editors), or when `extraDirty` says so
 * for edits that aren't field events (reordering, adding, deleting items).
 * While edited, closing asks first and leaving the page triggers the
 * browser's own "leave site?" prompt.
 */
export function useDirtyGuard(extraDirty = false) {
  const [touched, setTouched] = useState(false);
  const dirty = touched || extraDirty;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const markTouched = useCallback(() => setTouched(true), []);

  /** Wrap a close handler (backdrop, Cancel): asks first when there are edits. */
  const guardClose = useCallback(
    (close: () => void) => () => {
      if (!dirty || window.confirm(DISCARD_MSG)) close();
    },
    [dirty]
  );

  return {
    dirty,
    guardClose,
    /** Spread onto the editor's <form>. */
    formProps: { onInput: markTouched, onChange: markTouched },
  };
}
