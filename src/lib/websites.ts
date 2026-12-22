/**
 * Websites Thank built, shown on /websites. To add one, add an entry here and
 * run `node --experimental-strip-types scripts/website-shots.mjs <id>`: it takes
 * the 1200×750 screenshot. Screenshots then follow the live sites on their own
 * (.github/workflows/website-shots.yml). The facts are typed by hand: check them
 * against the live site and update WEBSITES_CHECKED.
 */
export type Website = {
  id: string;
  name: string;
  /** What it is, in a few words. */
  kind: string;
  detail: string;
  /** Up to three figures or features, shown as chips. */
  facts: string[];
  url: string;
  github: string;
  image: string;
};

export const WEBSITES_CHECKED = "2026-12-22";

export const WEBSITES: Website[] = [
  {
    id: "ct2you",
    name: "CT2You",
    kind: "ฝึกภาษาอังกฤษ ไทย จีน ญี่ปุ่น",
    detail:
      "ฝึกคำศัพท์วันละไม่กี่นาที ทุกคำมีคำอ่านและเสียง ตั้งแต่คำที่ใช้ทุกวันไปจนถึงศัพท์ AI วิทยาศาสตร์ และกฎหมาย เปิดครั้งแรกแล้วฝึกต่อได้แม้ไม่มีเน็ต",
    facts: ["5,348 คำศัพท์", "38 หมวด", "4 ภาษา"],
    url: "https://thanedpol.github.io/CT2you/",
    github: "https://github.com/Thanedpol/CT2you",
    image: "/websites/ct2you.webp",
  },
  {
    id: "historyforyou",
    name: "ลำดับกาล",
    kind: "ประวัติศาสตร์โลกในเส้นเวลาเดียว",
    detail:
      "ไล่ดูเหตุการณ์ตั้งแต่ยุคก่อนประวัติศาสตร์ถึงปัจจุบัน ทั้งระดับโลกและรายประเทศ อ่านเรื่องเล่าตามธีม เปิดแผนที่ดูพรมแดนตามยุค และเก็บเรื่องที่สนใจไว้อ่านหรือแชร์เป็นลิงก์ได้",
    facts: ["1,045 เหตุการณ์", "197 ประเทศ", "แผนที่ตามยุค"],
    url: "https://thanedpol.github.io/historyforyou/",
    github: "https://github.com/Thanedpol/historyforyou",
    image: "/websites/historyforyou.webp",
  },
  {
    id: "ai-data-everything",
    name: "AI Data Everything",
    kind: "เรียนสายงาน Data โดยมี AI เป็นติวเตอร์",
    detail:
      "เริ่มจากศูนย์จนมีผลงานไปสมัครงาน เลือกได้ระหว่าง Data Analytics, Data Science และ Data Engineering ฝึก SQL กับ Python แล้วตรวจคำตอบได้ในเบราว์เซอร์",
    facts: ["3 สายงาน", "138 แบบฝึก", "ไม่ต้องสมัคร"],
    url: "https://thanedpol.github.io/ai-data-everything/",
    github: "https://github.com/Thanedpol/ai-data-everything",
    image: "/websites/ai-data-everything.webp",
  },
  {
    id: "allgov",
    name: "AllGov",
    kind: "รวมแอปและบริการออนไลน์ของรัฐไทย",
    detail:
      "พิมพ์หรือพูดเรื่องที่อยากทำ เช่น ต่อภาษีรถ แล้วรู้ว่าต้องใช้แอปไหน ทุกบริการมีลิงก์ทางการ เป็นโครงการอิสระ ไม่ใช่เว็บไซต์ของหน่วยงานรัฐ",
    facts: ["304 แอปและเว็บ", "4,109 บริการ", "271 หน่วยงาน"],
    url: "https://thanedpol.github.io/allgov/",
    github: "https://github.com/Thanedpol/allgov",
    image: "/websites/allgov.webp",
  },
  {
    id: "math-sci-coding",
    name: "ที่มา",
    kind: "เรียนคณิต วิทย์ และ AI จากที่มาของสูตร",
    detail:
      "แต่ละบทเริ่มจากคำถามใกล้ตัว แล้วพาไล่ทีละขั้นจนได้สูตร มีภาพให้เลื่อนค่าแล้วเห็นผลทันที และช่วยเรียงบทตามพื้นฐานกับเวลาที่มีต่อวัน เรียนได้ตั้งแต่พื้นฐานถึงระดับมหาวิทยาลัย",
    facts: ["223 บท", "55 ภาพโต้ตอบ", "16 เส้นทางเรียน"],
    url: "https://thanedpol.github.io/math-sci-coding-tofuture/",
    github: "https://github.com/Thanedpol/math-sci-coding-tofuture",
    image: "/websites/math-sci-coding.webp",
  },
  {
    id: "allthai-dialects",
    name: "ไทยทุกถิ่น",
    kind: "เรียนภาษากลาง อีสาน เหนือ ใต้ และภาษาวัยรุ่น",
    detail:
      "วางประโยคเดียวกันที่พูดได้ห้าแบบไว้ข้างกัน แตะคำไหนก็เห็นว่าอีกสี่ภาษาใช้คำอะไร มีบทเรียนไวยากรณ์ คลังคำค้นได้ทั้งคำถิ่น คำกลาง และภาษาอังกฤษ และแบบฝึกที่ให้ทวนคำที่ตอบผิด",
    facts: ["5 ภาษา", "32 บทเรียน", "180 คำ"],
    url: "https://thanedpol.github.io/allthai-dialects/",
    github: "https://github.com/Thanedpol/allthai-dialects",
    image: "/websites/allthai-dialects.webp",
  },
];
