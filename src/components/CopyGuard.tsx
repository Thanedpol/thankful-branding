"use client";

import type { ReactNode, SyntheticEvent } from "react";

/** Form fields keep working: people still paste into the search box. */
const inField = (e: SyntheticEvent) =>
  e.target instanceof Element && !!e.target.closest("input, textarea");

const block = (e: SyntheticEvent) => {
  if (!inField(e)) e.preventDefault();
};

/**
 * Makes the page inside harder to copy: no text selection, copying, right-click
 * menu, or picture dragging (the rest is `.no-copy` in globals.css). It only
 * deters: screenshots and page source stay possible. The HTML is unchanged, so
 * search engines and screen readers read everything as before.
 */
export default function CopyGuard({ children }: { children: ReactNode }) {
  return (
    <div className="no-copy" onCopy={block} onCut={block} onContextMenu={block} onDragStart={block}>
      {children}
    </div>
  );
}
