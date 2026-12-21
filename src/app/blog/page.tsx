import BlogIndex from "@/components/BlogIndex";

// ISR: served from cache for instant navigation, regenerated at most once a
// minute (so scheduled posts appear promptly). Admin edits call revalidatePath
// ("/blog") for immediate freshness — see refreshPublic() in admin/actions.ts.
export const revalidate = 60;

const TITLE = "ข่าว AI และรีวิว AI ภาษาไทย — บล็อก Thankful";
const DESCRIPTION =
  "ข่าว AI และรีวิว AI ทั้งไทยและต่างประเทศ เล่าเป็นภาษาไทยให้เข้าใจง่าย โดยคุณแต้ง Thank Thanedpol Influencer สาย AI จากช่อง Thankful";
// Own canonical: without it the page inherits the layout's "/" and tells
// search engines it is a copy of the home page.
export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/blog" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/blog", type: "website" },
};

export default function BlogPage() {
  return <BlogIndex section="ai" />;
}
