import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { ApiError, fetchProfile, type Profile } from "@/lib/api";
import { formatDelta, formatRating } from "@/lib/ratings";
import { describeTermination, Result, Termination } from "@/lib/termination";
import {
  CATEGORY_LABELS,
  RatingCategory,
  describeTimeControl,
} from "@/lib/timeControls";
import {
  Alert,
  Box,
  Button,
  Chip,
  Link,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

type State =
  | { state: "loading"; slow: boolean }
  | { state: "not_found" }
  | { state: "error" }
  | { state: "ready"; profile: Profile };

const SLOW_MS = 2500;

const dateOf = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

/** A registered user's page: Ratings per category, their record and their latest games. */
export default function ProfilePage() {
  const router = useRouter();
  const username = typeof router.query.u === "string" ? router.query.u : null;
  const [view, setView] = useState<State>({ state: "loading", slow: false });

  useEffect(() => {
    if (!router.isReady) return;
    if (!username) {
      setView({ state: "not_found" });
      return;
    }
    let stale = false;
    setView({ state: "loading", slow: false });
    // the free host may be asleep: after a moment say so instead of just spinning
    const slow = setTimeout(
      () => !stale && setView({ state: "loading", slow: true }),
      SLOW_MS
    );
    fetchProfile(username)
      .then((profile) => !stale && setView({ state: "ready", profile }))
      .catch(
        (e) =>
          !stale &&
          setView(
            e instanceof ApiError && e.status === 404
              ? { state: "not_found" }
              : { state: "error" }
          )
      )
      .finally(() => clearTimeout(slow));
    return () => {
      stale = true;
      clearTimeout(slow);
    };
  }, [router.isReady, username]);

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", py: { xs: 1, sm: 3 } }}>
      <PageTitle title={`${username ?? "Profile"} · ${BRAND_NAME}`} />

      {view.state === "loading" && (
        <Box aria-busy="true">
          {view.slow && (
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
          <Skeleton height={56} width="50%" />
          <Skeleton height={120} />
          <Skeleton height={200} />
        </Box>
      )}

      {view.state === "error" && (
        <Alert severity="error">
          Could not load this profile. Try again in a moment.
        </Alert>
      )}

      {view.state === "not_found" && (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h1" sx={{ mb: 1 }}>
            No such player
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {username ? `There is no user called “${username}”. ` : ""}
            Guests have no profile.
          </Typography>
          <Button component={NextLink} href="/leaderboard" variant="outlined">
            See the Leaderboard
          </Button>
        </Paper>
      )}

      {view.state === "ready" && <ProfileView profile={view.profile} />}
    </Box>
  );
}

function ProfileView({ profile }: { profile: Profile }) {
  const { username, joinedAt, ratings, record, recentGames } = profile;
  const byCategory = new Map(ratings.map((r) => [r.category, r]));
  return (
    <Stack gap={3}>
      <Box>
        <Typography variant="h1" sx={{ overflowWrap: "anywhere" }}>
          {username}
        </Typography>
        <Typography color="text.secondary">
          Joined {dateOf(joinedAt)} · {record.wins} won, {record.losses} lost,{" "}
          {record.draws} drawn
        </Typography>
      </Box>

      <Box
        component="section"
        aria-label="Ratings"
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            sm: "repeat(4, minmax(0, 1fr))",
          },
        }}
      >
        {Object.values(RatingCategory).map((category) => {
          const rating = byCategory.get(category);
          return (
            <Paper
              key={category}
              variant="outlined"
              sx={{ p: 2, borderRadius: 3 }}
            >
              <Typography variant="body2" color="text.secondary">
                {CATEGORY_LABELS[category]}
              </Typography>
              <Typography
                className="tabular"
                sx={{
                  fontFamily: "Archivo Variable, system-ui, sans-serif",
                  fontWeight: 800,
                  fontSize: "1.75rem",
                  lineHeight: 1.2,
                }}
              >
                {rating ? formatRating(rating.rating, rating.provisional) : "—"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {rating
                  ? `${rating.gamesCount} rated ${rating.gamesCount === 1 ? "game" : "games"}`
                  : "Unrated"}
              </Typography>
            </Paper>
          );
        })}
      </Box>

      <Box component="section" aria-labelledby="recent-games">
        <Typography id="recent-games" variant="h2" sx={{ mb: 1.5 }}>
          Recent games
        </Typography>
        {recentGames.length === 0 ? (
          <Typography color="text.secondary">No finished games yet.</Typography>
        ) : (
          <Paper
            variant="outlined"
            sx={{ borderRadius: 3, overflow: "hidden" }}
          >
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {recentGames.map((game) => (
                <GameRow key={game.gameId} game={game} />
              ))}
            </Box>
          </Paper>
        )}
      </Box>
    </Stack>
  );
}

function GameRow({ game }: { game: Profile["recentGames"][number] }) {
  const won =
    (game.result === Result.WhiteWins && game.color === "w") ||
    (game.result === Result.BlackWins && game.color === "b");
  const outcome = game.result === Result.Draw ? "Draw" : won ? "Won" : "Lost";
  const how = describeTermination(
    {
      result: game.result as Result,
      termination: game.termination as Termination,
    },
    { white: "White", black: "Black" }
  );
  return (
    <Box
      component="li"
      sx={{
        borderTop: 1,
        borderColor: "divider",
        "&:first-of-type": { borderTop: 0 },
      }}
    >
      <Link
        component={NextLink}
        href={`/analysis?liveGameId=${encodeURIComponent(game.gameId)}${
          game.color === "b" ? "&orientation=black" : ""
        }`}
        underline="none"
        color="inherit"
        sx={{
          display: "grid",
          gridTemplateColumns: "3.5rem minmax(0, 1fr) auto",
          alignItems: "center",
          columnGap: 1.5,
          px: 2,
          py: 1.5,
          "&:hover": { bgcolor: "action.hover" },
        }}
      >
        <Typography
          sx={{
            fontWeight: 700,
            color: won ? "primary.main" : "text.primary",
          }}
        >
          {outcome}
        </Typography>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600 }}>
            vs {game.opponent}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {game.timeControl} ({describeTimeControl(game.timeControl)}) · {how}{" "}
            · {dateOf(game.finishedAt)}
          </Typography>
        </Box>
        <Stack alignItems="flex-end" gap={0.25}>
          <Chip
            size="small"
            variant="outlined"
            label={game.rated ? "Rated" : "Casual"}
          />
          {game.ratingBefore !== null && game.ratingAfter !== null && (
            <Typography
              className="tabular"
              variant="body2"
              color="text.secondary"
            >
              {formatDelta(game.ratingBefore, game.ratingAfter)}
            </Typography>
          )}
        </Stack>
      </Link>
    </Box>
  );
}
