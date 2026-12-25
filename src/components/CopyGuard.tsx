"use client";

import type { ReactNode, SyntheticEvent } from "react";

/** Form fields keep working: people still paste into the search box. */
const inField = (e: SyntheticEvent) =>
  e.target instanceof Element && !!e.target.closest("input, textarea");

const block = (e: SyntheticEvent) => {
  if (!inField(e)) e.preventDefault();
};

/** Links keep their right-click menu (open in a new tab), but not on a picture
 *  inside the link, where that menu would also offer to save it. */
const blockMenu = (e: SyntheticEvent) => {
  const onLink =
    e.target instanceof Element && !e.target.closest("img") && !!e.target.closest("a[href]");
  if (!onLink) block(e);
};

/**
 * Makes the page inside harder to copy: no text selection, copying, right-click
 * menu, or picture dragging (the rest is `.no-copy` in globals.css). It only
 * deters: screenshots and page source stay possible. The HTML is unchanged, so
 * search engines and screen readers read everything as before.
 */
export default function CopyGuard({ children }: { children: ReactNode }) {
  return (
    <div className="no-copy" onCopy={block} onCut={block} onContextMenu={blockMenu} onDragStart={block}>
      {children}
    </div>
  );
}
