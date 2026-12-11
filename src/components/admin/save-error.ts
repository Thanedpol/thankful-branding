/**
 * Readable text for a server action that THREW (rather than returning
 * `{ error }`): an expired passcode, a timeout, a dropped connection, or a page
 * left open across a deploy whose action ids no longer exist.
 */
export function thrownSaveMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : "";
  if (/Server Action|failed-to-find-server-action|was not found on the server/i.test(msg))
    return "เว็บมีการอัปเดตหลังจากคุณเปิดหน้านี้ — ยังไม่ได้บันทึก กรุณาคัดลอกงานไว้ก่อน แล้วรีเฟรชหน้า (F5)";
  if (/unauthori[sz]ed/i.test(msg))
    return "เซสชันแอดมินหมดอายุ — ยังไม่ได้บันทึก เปิดแท็บใหม่ไปที่ /admin/login เข้าสู่ระบบ แล้วกลับมากด Save อีกครั้ง";
  return (
    "บันทึกไม่สำเร็จ — อาจใช้เวลานานเกินไปหรือการเชื่อมต่อหลุด กรุณาลองอีกครั้ง" +
    (msg ? ` (${msg})` : "")
  );
}
