import type { Metadata } from "next";
import { BRAND_NAME } from "@/constants";

/** The public address of the site (no trailing slash), set at build time; empty in development. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(
  /\/$/,
  ""
);

export const DESCRIPTION =
  "Play live chess and analyze your games for free with Stockfish.";

interface PageSeo {
  /** the page's own title; the site name is added by the root template */
  title: string;
  description: string;
  /** the path, for the canonical link and the share URL */
  path: string;
  /** pages with nothing to find in a search (sign-in, a live game): keep them out of the index */
  noindex?: boolean;
}

/** The metadata of one page: title, description, canonical, share card, and the index rule. */
export function pageMetadata({
  title,
  description,
  path,
  noindex,
}: PageSeo): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${BRAND_NAME}`, description, url: path },
    twitter: { title: `${title} | ${BRAND_NAME}`, description },
    ...(noindex && { robots: { index: false, follow: false } }),
  };
}
