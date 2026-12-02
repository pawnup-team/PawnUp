import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Play chess online",
  description:
    "Pick a time control and get paired with an opponent: bullet, blitz, rapid or classical, rated or casual. Guests welcome.",
  path: "/lobby",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
