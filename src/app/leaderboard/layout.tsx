import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Chess leaderboard",
  description:
    "The top 50 rated players in bullet, blitz, rapid and classical.",
  path: "/leaderboard",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
