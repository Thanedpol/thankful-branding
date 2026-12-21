/**
 * The Data & Marketing story: Thai higher education, academic year 2569 (2026),
 * semester 1. The figures come from the ministry's public dashboards as of
 * 14 Nov 2026 and were read back from them on DATA_CHECKED.
 */
export const DATA_CHECKED = "2026-12-21";

export const STORY = {
  path: "/data-marketing",
  title: "หลักสูตรมหาวิทยาลัยเพิ่มขึ้น แต่นักศึกษาลดลง 44,520 คน",
  description:
    "ข้อมูล สป.อว. ปีการศึกษา 2569 พบหลักสูตร 18,013 หลักสูตร ไม่มีนักศึกษา 3,283 หลักสูตร เกือบ 1 ใน 5 ขณะที่นักศึกษาลดลง 2.16% พร้อมมุมมองการตลาดที่มหาวิทยาลัยและคนทำคอร์สเรียนนำไปใช้ได้",
};

/** This year against last year, both in semester 1. */
export const HEADLINES = [
  { label: "หลักสูตรทั้งหมด", value: 18013, before: 17758, unit: "หลักสูตร" },
  { label: "หลักสูตรที่ไม่มีนักศึกษา", value: 3283, before: 3170, unit: "หลักสูตร" },
  { label: "นักศึกษาปัจจุบัน", value: 2018317, before: 2062837, unit: "คน" },
  { label: "นักศึกษาเข้าใหม่", value: 525851, before: 549807, unit: "คน" },
];

export const WITH_STUDENTS = 14730;
export const WITH_STUDENTS_BEFORE = 14588;
export const WITHOUT_STUDENTS = 3283;
export const COURSES = 18013;
export const STUDENTS = 2018317;
export const STUDENTS_BEFORE = 2062837;

export const NEW_STUDENTS = [
  { year: 2564, value: 420209 },
  { year: 2565, value: 442681 },
  { year: 2566, value: 464634 },
  { year: 2567, value: 517300 },
  { year: 2568, value: 549807 },
  { year: 2569, value: 525851 },
];

/** Programmes without students, out of all programmes of that kind of university. */
export const INSTITUTIONS = [
  { name: "เอกชน", none: 613, all: 2802 },
  { name: "ราชภัฏ", none: 674, all: 4008 },
  { name: "ในกำกับของรัฐ", none: 1024, all: 6674 },
  { name: "เทคโนโลยีราชมงคล", none: 203, all: 1436 },
];

/** Share of programmes without students, %, as printed on the dashboard. */
export const FIELDS = [
  { name: "ธุรกิจ บริหาร และกฎหมาย", rate: 21.69 },
  { name: "ศิลปศาสตร์และมนุษยศาสตร์", rate: 18.38 },
  { name: "สุขภาพและสวัสดิการ", rate: 17.24 },
  { name: "วิศวกรรม การผลิต และก่อสร้าง", rate: 17.23 },
  { name: "การศึกษา", rate: 16.14 },
];

export const SKILL_GAPS = [
  { name: "ทักษะดิจิทัล", rate: 74.1 },
  { name: "การอ่านให้เข้าใจ", rate: 64.7 },
  { name: "ทักษะสังคมและอารมณ์", rate: 30.3 },
];

export const SCENARIO_DROPS = [0, 5, 10, 15, 20];

/** Government data the figures were read from. */
export const PORTAL_URL = "https://info.mhesi.go.th/BI_DASHBOARDSMHESIPUB.php";
export const PRIMARY_SOURCES = [
  {
    name: "สป.อว. รายงานสารสนเทศเชิงยุทธศาสตร์ (BI Dashboard)",
    note: "หน้ารวม Dashboard ของสำนักงานปลัดกระทรวงการอุดมศึกษา วิทยาศาสตร์ วิจัยและนวัตกรรม",
    url: PORTAL_URL,
  },
  {
    name: "สป.อว. Dashboard การพัฒนาหลักสูตร",
    note: "ข้อมูล ณ 14 พ.ย. 2569",
    url: "https://app.powerbi.com/view?r=eyJrIjoiNDMzOGMxM2YtZGM4OC00ZWNmLWE2YjUtNjlhNzlmYzAwNDE4IiwidCI6IjBkNjM0NDk0LTY5ODgtNGIzYS05ZGZjLTA3ODQ1NzAyMzdmZSIsImMiOjEwfQ%3D%3D",
  },
  {
    name: "สป.อว. Dashboard การพัฒนากำลังคนของสถาบันอุดมศึกษา",
    note: "ข้อมูล ณ 14 พ.ย. 2569",
    url: "https://app.powerbi.com/view?r=eyJrIjoiYmM5YjdkNjctYTE3NC00ODI3LWIwOGItZDBiYjBlNDg2ZWEyIiwidCI6IjBkNjM0NDk0LTY5ODgtNGIzYS05ZGZjLTA3ODQ1NzAyMzdmZSIsImMiOjEwfQ%3D%3D",
  },
];

export const EDUZONES_URL = "https://www.eduzones.com/2026/12/20/eduzones-data-insight/";
export const OTHER_SOURCES = [
  {
    name: "Eduzones Data Insight EP.01",
    note: "เผยแพร่ 20 ธ.ค. 2569 ข้อมูลหลักสูตร ณ 8 พ.ย. 2569",
    url: EDUZONES_URL,
  },
  {
    name: "สำนักงานปลัดกระทรวง อว. ข่าวประชุม กกอ. และ กมอ.",
    note: "เผยแพร่ 18 ธ.ค. 2569",
    url: "https://ops.mhesi.go.th/en/ches-news/item/16099-2026-12-18-10-19-39",
  },
  {
    name: "สำนักงานสถิติแห่งชาติ Thailand Indicators 2568",
    note: "สัดส่วนประชากรปี 2565 ถึง 2567",
    url: "https://www.nso.go.th/public/e-book/Indicators-ASEAN/Thailand-Indicators-2568/8/",
  },
  {
    name: "World Bank, Fostering Foundational Skills in Thailand",
    note: "ร่วมกับ กสศ. และมหาวิทยาลัยธรรมศาสตร์ ปี 2567",
    url: "https://www.worldbank.org/en/country/thailand/publication/fostering-foundational-skills-in-thailand",
  },
];
