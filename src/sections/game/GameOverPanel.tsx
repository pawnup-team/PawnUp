import { fetchGamePgn } from "@/lib/api";
import type { GameOverSummary } from "@/lib/live/summary";
import { formatRatingChange } from "@/lib/ratings";
import { shareOrCopy } from "@/lib/share";
import type { RatingChanges } from "@/types/live";
import { Alert, Button, Paper, Stack, Typography } from "@mui/material";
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
    <Paper
      variant="outlined"
      role="status"
      sx={{
        p: 2.5,
        borderRadius: 3,
        borderColor: summary.outcome === "won" ? "primary.main" : "divider",
      }}
    >
      <Typography variant="h2" component="p">
        {summary.headline}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        {summary.detail}
      </Typography>
      {ratingChanges && (
        <Stack
          component="dl"
          gap={0.5}
          aria-label="Rating changes"
          sx={{ m: 0, mb: 2 }}
        >
          {(["white", "black"] as const).map((side) => (
            <Stack
              key={side}
              direction="row"
              justifyContent="space-between"
              gap={2}
            >
              <Typography component="dt" noWrap>
                {names[side]}
                {side === (color === "w" ? "white" : "black") ? " (you)" : ""}
              </Typography>
              <Typography
                component="dd"
                className="tabular"
                sx={{ m: 0, fontWeight: 700, whiteSpace: "nowrap" }}
              >
                {formatRatingChange(
                  ratingChanges[side].before,
                  ratingChanges[side].after,
                  ratingChanges[side].provisional
                )}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
      {downloadError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {downloadError}
        </Alert>
      )}
      <Stack gap={1.25}>
        <Button
          component={NextLink}
          href="/lobby"
          variant="contained"
          size="large"
        >
          New game
        </Button>
        <Button component={NextLink} href={analysisHref} variant="outlined">
          Analyze this game
        </Button>
        <Button
          variant="outlined"
          onClick={async () => {
            const link = `${window.location.origin}/analysis?liveGameId=${encodeURIComponent(gameId)}`;
            const outcome = await shareOrCopy(link, "My PawnUp game");
            setShared(outcome === "copied" ? "Link copied" : null);
          }}
        >
          {shared ?? "Share game"}
        </Button>
        <Button variant="text" onClick={download}>
          Download PGN
        </Button>
      </Stack>
    </Paper>
  );
}
