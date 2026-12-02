import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Providers from "./providers";
import { BRAND_NAME } from "@/constants";
import { SESSION_KEY } from "@/lib/session";
import { cssVariables, THEME_STORAGE_KEY } from "@/theme/tokens";

import { DESCRIPTION, SITE_URL } from "@/lib/seo";

// Runs before first paint, on "/" only, so nobody sees the landing page flash by:
//  - old analysis links (/?gameId=..., /?lichessGameId=...) go to /analysis with their query;
//  - a stored session (User or Guest) goes to the Lobby.
// app/page.tsx does the same through the router, as a fallback.
const FORWARD_FROM_LANDING = `try{var l=location;if(l.pathname==="/"){if(/[?&](gameId|lichessGameId)=/.test(l.search)){l.replace("/analysis"+l.search)}else if(!l.search&&localStorage.getItem(${JSON.stringify(SESSION_KEY)})){l.replace("/lobby")}}}catch(e){}`;

// Runs before first paint: puts the stored theme on <html> (Light unless the stored choice is
// dark), so the first frame is already the right colour. Layout (sections/layout) keeps it in
// sync afterwards. There is no system-theme branch on purpose.
const APPLY_THEME = `try{document.documentElement.dataset.theme=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="true"?"pawnup-dark":"pawnup-light"}catch(e){document.documentElement.dataset.theme="pawnup-light"}`;

const rule = (selector: string, vars: Record<string, string>, scheme: string) =>
  `${selector}{color-scheme:${scheme};${Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";")};background:var(--background);color:var(--foreground)}`;
// the first frame is already the right colours: Light unless the stored choice is dark
const THEME_CSS =
  rule('html:not([data-theme="pawnup-dark"])', cssVariables("light"), "light") +
  rule('html[data-theme="pawnup-dark"]', cssVariables("dark"), "dark");

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: BRAND_NAME,
  description: DESCRIPTION,
  applicationCategory: "GameApplication",
  genre: "Chess",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  ...(SITE_URL && { url: SITE_URL }),
};

export const metadata: Metadata = {
  // relative URLs below (canonical, images) become absolute against this
  metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
  title: {
    default: `${BRAND_NAME}: play chess online, analyze with Stockfish`,
    template: `%s | ${BRAND_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: BRAND_NAME,
  keywords: [
    "play chess online",
    "chess analysis",
    "Stockfish",
    "free chess",
    "chess game review",
    "rated chess",
    "chess leaderboard",
  ],
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
  openGraph: {
    type: "website",
    siteName: BRAND_NAME,
    locale: "en",
    title: BRAND_NAME,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND_NAME,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF9F3" },
    { media: "(prefers-color-scheme: dark)", color: "#0F0C0A" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: APPLY_THEME sets data-theme before React hydrates
    <html lang="en" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: APPLY_THEME }} />
        <script dangerouslySetInnerHTML={{ __html: FORWARD_FROM_LANDING }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
