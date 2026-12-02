import { Suspense, type ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Log in or register",
  description: "Create a free account for rated games, or play as a Guest.",
  path: "/login",
  noindex: true,
});

export default function Layout({ children }: { children: ReactNode }) {
  // the pages below read the query string, which needs a Suspense boundary
  return <Suspense>{children}</Suspense>;
}
