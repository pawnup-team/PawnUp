import { Suspense, type ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Live game",
  description: "A live game in progress.",
  path: "/game",
  noindex: true,
});

export default function Layout({ children }: { children: ReactNode }) {
  // the pages below read the query string, which needs a Suspense boundary
  return <Suspense>{children}</Suspense>;
}
