import Panel from "@/components/Panel";
import { fetchGamePgn } from "@/lib/api";
import type { GameOverSummary } from "@/lib/live/summary";
import { formatRatingChange } from "@/lib/ratings";
import { shareOrCopy } from "@/lib/share";
import type { RatingChanges } from "@/types/live";
import NextLink from "next/link";
import { useState } from "react";

interface Props {
  gameId: string;
  summary: GameOverSummary;
  /** the player's color, so Analysis opens from their side */
  color: "w" | "b" | null;
  /** a rated game between two users: each side's Rating before and after; null otherwise */
  ratingChanges: RatingChanges | null;
  names: { white: string; black: string };
}

/** Shown when the server sends game_over: the Result and Termination, then what to do next. */
export default function GameOverPanel({
  gameId,
  summary,
  color,
  ratingChanges,
  names,
}: Props) {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [shared, setShared] = useState<string | null>(null);

  const download = async () => {
    setDownloadError(null);
    try {
      const pgn = await fetchGamePgn(gameId);
      const url = URL.createObjectURL(
        new Blob([pgn], { type: "application/x-chess-pgn" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `pawnup-${gameId}.pgn`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError("Could not download the PGN. Try again in a moment.");
    }
  };

  const analysisHref = `/analysis?liveGameId=${encodeURIComponent(gameId)}${
    color === "b" ? "&orientation=black" : ""
  }`;

  return (
    <Panel
      role="status"
      highlight={summary.outcome === "won"}
      className="p-5 sm:p-5"
    >
      <p className="text-xl font-extrabold">{summary.headline}</p>
      <p className="mt-1 mb-4 text-base-content/70">{summary.detail}</p>
      {ratingChanges && (
        <dl
          aria-label="Rating changes"
          className="m-0 mb-4 flex flex-col gap-1"
        >
          {(["white", "black"] as const).map((side) => (
            <div key={side} className="flex justify-between gap-4">
              <dt className="truncate">
                {names[side]}
                {side === (color === "w" ? "white" : "black") ? " (you)" : ""}
              </dt>
              <dd className="tabular m-0 font-bold whitespace-nowrap">
                {formatRatingChange(
                  ratingChanges[side].before,
                  ratingChanges[side].after,
                  ratingChanges[side].provisional
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {downloadError && (
        <div role="alert" className="alert alert-soft alert-error mb-4">
          {downloadError}
        </div>
      )}
      <div className="flex flex-col gap-2.5">
        <NextLink href="/lobby" className="btn btn-primary btn-lg">
          New game
        </NextLink>
        <NextLink href={analysisHref} className="btn btn-outline">
          Analyze this game
        </NextLink>
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            const link = `${window.location.origin}/analysis?liveGameId=${encodeURIComponent(gameId)}`;
            const outcome = await shareOrCopy(link, "My PawnUp game");
            setShared(outcome === "copied" ? "Link copied" : null);
          }}
        >
          {shared ?? "Share game"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={download}>
          Download PGN
        </button>
      </div>
    </Panel>
  );
}
