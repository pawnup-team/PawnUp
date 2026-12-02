import { Suspense, type ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Player profile",
  description: "A player's ratings, record and latest games.",
  path: "/profile",
  noindex: true,
});

export default function Layout({ children }: { children: ReactNode }) {
  // the pages below read the query string, which needs a Suspense boundary
  return <Suspense>{children}</Suspense>;
}
