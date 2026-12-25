/** Names and formatting for the Insightist content posts, safe to use in the browser.
 *  If the CONTENT_GROUP heading is renamed in Admin, change it here too. */
export const CONTENT_GROUP = "Content Insightist";
export const CONTENT_PATH = "/portfolio/insightist/content";

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** "2026-06-27" → "27 มิ.ย. 2569" */
export function thaiDate(d?: string): string {
  const [y, m, day] = (d ?? "").split("-").map(Number);
  return y && m && day ? `${day} ${MONTHS[m - 1]} ${y + 543}` : "";
}

/** Imported artworks have a small copy next to them for the cards. */
export const thumbOf = (src: string) => src.replace("/content/full/", "/content/thumb/");
