/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't announce the framework in every response header.
  poweredByHeader: false,
  experimental: {
    // Admin collection saves post a JSON payload that can exceed the 1 MB
    // default (a medium collection with full session bodies), so give it room.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Insightist content posts are stored as their own collection but live under Insightist.
  async redirects() {
    return [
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
