import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { fetchLeaderboard, type LeaderboardRow } from "@/lib/api";
import { formatRating } from "@/lib/ratings";
import { CATEGORY_LABELS, RatingCategory } from "@/lib/timeControls";
import {
  Alert,
  Box,
  Link,
  Paper,
  Skeleton,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useEffect, useState } from "react";

const CATEGORIES = Object.values(RatingCategory);
const SLOW_MS = 2500;

type Board =
  | { state: "loading"; slow: boolean }
  | { state: "error" }
  | { state: "ready"; rows: LeaderboardRow[] };

/**
 * The Leaderboard: the best Ratings in one Rating Category. Provisional Ratings are listed and
 * marked with "?" (few players yet: hiding them would leave the board empty).
 */
export default function Leaderboard() {
  const [category, setCategory] = useState<RatingCategory>(
    RatingCategory.Blitz
  );
  const [board, setBoard] = useState<Board>({ state: "loading", slow: false });

  useEffect(() => {
    let stale = false;
    setBoard({ state: "loading", slow: false });
    // the free host may be asleep: after a moment say so instead of just spinning
    const slow = setTimeout(
      () => !stale && setBoard({ state: "loading", slow: true }),
      SLOW_MS
    );
    fetchLeaderboard(category)
      .then(
        ({ entries }) => !stale && setBoard({ state: "ready", rows: entries })
      )
      .catch(() => !stale && setBoard({ state: "error" }))
      .finally(() => clearTimeout(slow));
    return () => {
      stale = true;
      clearTimeout(slow);
    };
  }, [category]);

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", py: { xs: 1, sm: 3 } }}>
      <PageTitle title={`${BRAND_NAME} Leaderboard`} />
      <Typography variant="h1" sx={{ mb: 2 }}>
        Leaderboard
      </Typography>

      <Tabs
        value={category}
        onChange={(_, value: RatingCategory) => setCategory(value)}
        variant="fullWidth"
        aria-label="Rating Category"
        sx={{ mb: 2 }}
      >
        {CATEGORIES.map((c) => (
          <Tab key={c} value={c} label={CATEGORY_LABELS[c]} />
        ))}
      </Tabs>

      {board.state === "loading" && (
        <Box aria-busy="true">
          {board.slow && (
            <Alert
              severity="info"
              variant="outlined"
              role="status"
              sx={{ mb: 2 }}
            >
              Waking the server. The free host sleeps when idle and can take up
              to a minute to start.
            </Alert>
          )}
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={52} />
          ))}
        </Box>
      )}

      {board.state === "error" && (
        <Alert severity="error">
          Could not load the Leaderboard. Try again in a moment.
        </Alert>
      )}

      {board.state === "ready" && board.rows.length === 0 && (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h2" sx={{ mb: 0.5 }}>
            No rated {CATEGORY_LABELS[category]} games yet
          </Typography>
          <Typography color="text.secondary">
            Play a rated game with an account to appear here.{" "}
            <Link component={NextLink} href="/lobby">
              Go to the Lobby
            </Link>
          </Typography>
        </Paper>
      )}

      {board.state === "ready" && board.rows.length > 0 && (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "hidden" }}>
          <Box
            component="ol"
            aria-label={`${CATEGORY_LABELS[category]} Leaderboard`}
            sx={{ listStyle: "none", m: 0, p: 0 }}
          >
            {board.rows.map((row) => (
              <Box
                component="li"
                key={row.username}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "2.5rem minmax(0, 1fr) auto auto",
                  alignItems: "center",
                  columnGap: { xs: 1.5, sm: 2.5 },
                  px: 2,
                  py: 1.5,
                  borderTop: 1,
                  borderColor: "divider",
                  "&:first-of-type": { borderTop: 0 },
                }}
              >
                <Typography className="tabular" color="text.secondary">
                  {row.rank}
                </Typography>
                <Link
                  component={NextLink}
                  href={`/profile?u=${encodeURIComponent(row.username)}`}
                  underline="hover"
                  color="text.primary"
                  noWrap
                  sx={{ fontWeight: 650 }}
                >
                  {row.username}
                </Link>
                <Typography
                  className="tabular"
                  sx={{ fontWeight: 700, textAlign: "right" }}
                  aria-label={
                    row.provisional
                      ? `${Math.round(row.rating)}, provisional`
                      : undefined
                  }
                >
                  {formatRating(row.rating, row.provisional)}
                </Typography>
                <Typography
                  className="tabular"
                  variant="body2"
                  color="text.secondary"
                  sx={{ minWidth: "4.5rem", textAlign: "right" }}
                >
                  {row.gamesCount} {row.gamesCount === 1 ? "game" : "games"}
                </Typography>
              </Box>
            ))}
          </Box>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: "divider" }}
          >
            A ? marks a Provisional Rating: the player has few games, so the
            number is still settling.
          </Typography>
        </Paper>
      )}
    </Box>
  );
}
