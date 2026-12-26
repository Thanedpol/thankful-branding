import BlogIndex from "@/components/BlogIndex";

// Same freshness rules as /ai.
export const revalidate = 60;

const TITLE = "Data & Marketing ข่าวข้อมูลและการตลาดภาษาไทย | Thankful";
const DESCRIPTION =
  "ข่าว Data และ Marketing ภาษาไทย อ่านตัวเลขจากแหล่งข้อมูลจริงแล้วเล่าในมุมการตลาด โดยคุณแต้ง Thank Thanedpol จากช่อง Thankful";
export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/data-and-marketing" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/data-and-marketing", type: "website", images: ["/opengraph-image"] },
};

export default function DataMarketingPage() {
  return <BlogIndex section="data" />;
}
