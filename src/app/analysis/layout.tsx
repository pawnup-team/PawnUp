import { Suspense, type ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Chess game analysis with Stockfish",
  description:
    "Load a game from Chess.com, Lichess or a PGN and see every mistake, blunder and best move, free, with Stockfish.",
  path: "/analysis",
});

export default function Layout({ children }: { children: ReactNode }) {
  // the pages below read the query string, which needs a Suspense boundary
  return <Suspense>{children}</Suspense>;
}
