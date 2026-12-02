import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Play chess against the computer",
  description:
    "Play Stockfish at any strength from 1320 to 3190 Elo, take back moves, and review the game afterwards.",
  path: "/computer",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
