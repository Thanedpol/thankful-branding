/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't announce the framework in every response header.
  poweredByHeader: false,
  // The PDF report: pdfkit reads its own data files, and the fonts are opened by path.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/admin/analytics/export": ["./src/assets/fonts/*.ttf"] },
  experimental: {
    // Admin collection saves post a JSON payload that can exceed the 1 MB
    // default (a medium collection with full session bodies), so give it room.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Insightist content posts are stored as their own collection but live under Insightist.
  async redirects() {
    return [
      // Articles moved from /blog into their section on 2026-12-26: first the
      // Data & Marketing ones that had a /blog address, then all the rest.
      ...[
        "ai-graveyard-2026",
        "thai-university-programs-students-2569",
        "thammasat-graduate-outcomes-2569",
        "thai-retail-ai-shopping-assistant-2569",
      ].map((slug) => ({ source: `/blog/${slug}`, destination: `/data-and-marketing/${slug}`, permanent: true })),
      { source: "/blog", destination: "/ai", permanent: true },
      { source: "/blog/:slug", destination: "/ai/:slug", permanent: true },
      { source: "/data-marketing", destination: "/data-and-marketing", permanent: true },
      { source: "/portfolio/insightist-content", destination: "/portfolio/insightist/content", permanent: true },
      { source: "/portfolio/insightist-content/:post", destination: "/portfolio/insightist/content/:post", permanent: true },
      {
        source: "/portfolio/insightist/70-claude-features-in-2-months",
        destination: "/portfolio/insightist/content/2026-04-28-70-2-anthropic-claude",
        permanent: true,
      },
    ];
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Allow any https image host — admins paste cover/thumbnail URLs from
    // arbitrary sites (news CDNs, etc.), so the optimizer must accept them all.
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
};

export default nextConfig;
