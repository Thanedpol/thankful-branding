import type { Metadata } from "next";
import {
  Kanit,
  Anuphan,
  Share_Tech_Mono,
  Noto_Sans_SC,
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppProvider";
import SiteBackdrop from "@/components/space/SiteBackdrop";
import { hasPublishedProducts } from "@/lib/shop-flag";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_TITLE, BRAND } from "@/lib/seo";

// Kanit and Anuphan are the fonts of the Thankful YouTube and TikTok clips.
// Both draw Thai and Latin, so headings and text look the same on any device.
const kanit = Kanit({
  subsets: ["thai", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-kanit",
  display: "swap",
});

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

// Latin labels only; Thai in the same labels falls to Anuphan (tailwind.config).
const shareTechMono = Share_Tech_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-share-tech-mono",
  display: "swap",
  adjustFontFallback: false,
});

const notoSC = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto-sc",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: BRAND,
  keywords: [
    "AI",
    "ปัญญาประดิษฐ์",
    "ข่าว AI",
    "AI news",
    "ธุรกิจ",
    "business",
    "เทคโนโลยี",
    "technology",
    "วิทยาศาสตร์",
    "science",
    "Thankful",
    "Thank Thanedpol",
    "Influencer สาย AI",
    "อินฟลูเอนเซอร์สาย AI",
    "รีวิว AI",
    "AI review",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/rss.xml",
      "application/atom+xml": "/atom.xml",
      "application/feed+json": "/feed.json",
    },
  },
  robots: { index: true, follow: true },
  verification: {
    google: "qn8OHedMHOxPLuILt06k6oPP5n-y3ANMMAz6rypMtqM",
    // Bing Webmaster Tools (feeds ChatGPT search and Copilot). Optional — Bing
    // can also verify by importing the site from Google Search Console.
    ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION && {
      other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION },
    }),
  },
  // Browser-tab / bookmark / home-screen icon — the same round Thankful mark the
  // header shows. Served from /public, so dropping in a new file updates both.
  icons: {
    icon: "/thankful-logo.png",
    shortcut: "/thankful-logo.png",
    apple: "/thankful-logo.png",
  },
  openGraph: {
    type: "website",
    siteName: BRAND,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    locale: "th_TH",
    alternateLocale: ["en_US", "zh_CN"],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

// Applies the saved theme before paint to avoid a flash of the wrong mode.
const noFlashTheme = `(function(){try{var t=localStorage.getItem('theme')||'dark';document.documentElement.dataset.theme=t;var l=localStorage.getItem('locale');if(l)document.documentElement.lang=l;}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasShop = await hasPublishedProducts();

  return (
    <html lang="th" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashTheme }} />
      </head>
      <body
        className={`${kanit.variable} ${anuphan.variable} ${shareTechMono.variable} ${notoSC.variable} font-body antialiased space-scope`}
      >
        <AppProvider hasShop={hasShop}>
          <SiteBackdrop />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
