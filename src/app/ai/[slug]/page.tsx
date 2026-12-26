import ArticlePage, { articleMetadata } from "@/components/ArticlePage";

export const revalidate = 0; // see ArticlePage
export const generateMetadata = articleMetadata;

export default function AiArticle({ params }: { params: Promise<{ slug: string }> }) {
  return <ArticlePage params={params} section="ai" />;
}
