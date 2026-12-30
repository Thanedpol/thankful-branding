/** What Google Search Console reports, in the shape the Admin page shows. */
export interface SearchRow {
  label: string;
  clicks: number;
  impressions: number;
  /** Average place in the results; 1 is the top. */
  position: number;
}
export type SearchReport =
  | { status: "off" }
  | { status: "error"; reason: "key" | "access" | "google" }
  | { status: "ok"; clicks: number; impressions: number; queries: SearchRow[]; pages: SearchRow[] };

/** Seen often but not at the top: a better title or a fuller answer could win these. */
export const nearMisses = (rows: SearchRow[]) =>
  rows.filter((q) => q.impressions >= 10 && q.position > 3 && q.position <= 20).slice(0, 5);
