import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { useLiveConnection } from "@/hooks/useLiveConnection";
import { useNow } from "@/hooks/useNow";
import { useSession } from "@/hooks/useSession";
import { ApiError, fetchProfile, playAsGuest } from "@/lib/api";
import type { LobbyTimeControl } from "@/lib/timeControls";
import ConnectionNote from "@/sections/lobby/connectionNote";
import PlayAFriend from "@/sections/lobby/playAFriend";
import {
  SEEK_ERROR_CODES,
  seekErrorMessage,
} from "@/sections/lobby/seekErrors";
import SeekingCard from "@/sections/lobby/seekingCard";
import TimeControlGrid from "@/sections/lobby/timeControlGrid";
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Theme,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";

// Three states that must not look alike: selected (accent edge), available but not selected
// (full-strength text, solid edge) and unavailable to a Guest (dimmed text, dashed edge).
const gameTypeButtonSx = {
  color: "text.primary",
  borderStyle: "solid",
  "&:hover": { bgcolor: "action.hover" },
  "&.Mui-selected": {
    color: "text.primary",
    bgcolor: "secondary.main",
    borderColor: "primary.main",
    boxShadow: (theme: Theme) => `inset 0 -3px 0 ${theme.palette.primary.main}`,
    "&:hover": { bgcolor: "secondary.main" },
  },
  "&.Mui-disabled": {
    color: "text.disabled",
    borderStyle: "dashed",
    bgcolor: "transparent",
  },
  // while a Seek waits the whole group is disabled, but the chosen type must stay readable
  "&.Mui-disabled.Mui-selected": {
    color: "text.primary",
    borderStyle: "solid",
    bgcolor: "secondary.main",
  },
};

interface WantedSeek {
  timeControl: LobbyTimeControl;
  rated: boolean;
}

/**
 * The Lobby: where a user creates a Seek. Clicking a Time Control sends `seek`; the server's
 * `seek_queued` shows the seeking card; `game_start` takes both players to /game. The queue
 * lives on the server, so a dropped connection loses the Seek and we send it again on reconnect.
 */
export default function Lobby() {
  const { connection, status, session, ready } = useLiveConnection();
  const { signIn } = useSession();
  const router = useRouter();
  const [rated, setRated] = useState(false);
  const [queued, setQueued] = useState<(WantedSeek & { since: number }) | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [guestBusy, setGuestBusy] = useState(false);
  const wanted = useRef<WantedSeek | null>(null); // what the player asked for, until it is over
  const now = useNow(1000);

  useEffect(() => {
    setActiveGameId(connection.getActiveGameId());
    return connection.subscribe((message) => {
      setActiveGameId(connection.getActiveGameId());
      switch (message.type) {
        case "seek_queued":
          setQueued({
            timeControl: message.timeControl as LobbyTimeControl,
            rated: message.rated,
            since: Date.now(),
          });
          break;
        case "seek_cancelled": // also when a Challenge replaced the Seek
          wanted.current = null;
          setQueued(null);
          break;
        case "game_start":
          wanted.current = null;
          router.push({ pathname: "/game", query: { id: message.gameId } });
          break;
        case "error":
          // only while a Seek is wanted: the Play a friend card shows its own errors
          if (wanted.current && SEEK_ERROR_CODES.includes(message.code)) {
            wanted.current = null;
            setQueued(null);
            setError(seekErrorMessage(message.code, message.message));
          }
          break;
      }
    });
  }, [connection, router]);

  // the server forgets a Seek when the socket drops: send it again once we are back
  useEffect(() => {
    if (status === "connected" && wanted.current)
      connection.send({ type: "seek", ...wanted.current });
  }, [connection, status]);

  const isGuest = session?.participant.is_guest ?? false;

  // a registered user sees their Rating beside each Rating Category (Guests have none)
  const username = isGuest ? null : (session?.participant.username ?? null);
  const [ratings, setRatings] = useState<
    Record<string, { rating: number; provisional: boolean }>
  >({});
  useEffect(() => {
    setRatings({});
    if (!username) return;
    let stale = false;
    fetchProfile(username)
      .then(
        ({ ratings: list }) =>
          !stale &&
          setRatings(Object.fromEntries(list.map((r) => [r.category, r])))
      )
      .catch(() => {}); // the Ratings are a nicety: the Lobby works without them
    return () => {
      stale = true;
    };
  }, [username]);
  const effectiveRated = rated && !isGuest;
  const connected = status === "connected";
  const seeking = queued ?? wanted.current;

  const choose = useCallback(
    (timeControl: LobbyTimeControl) => {
      setError(null);
      const seek = { timeControl, rated: effectiveRated };
      if (!connection.send({ type: "seek", ...seek })) {
        setError("Not connected yet. Try again in a moment.");
        return;
      }
      wanted.current = seek;
      setQueued({ ...seek, since: Date.now() });
    },
    [connection, effectiveRated]
  );

  const cancel = () => {
    wanted.current = null;
    setQueued(null);
    connection.send({ type: "cancel_seek" });
  };

  const continueAsGuest = async () => {
    setGuestBusy(true);
    setError(null);
    try {
      signIn(await playAsGuest());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setGuestBusy(false);
    }
  };

  if (!ready) return null;

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", py: { xs: 1, sm: 3 } }}>
      <PageTitle title={`${BRAND_NAME} Lobby`} />

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        gap={2}
        sx={{ mb: 3 }}
      >
        <Typography variant="h1">Lobby</Typography>
        {session && (
          <Chip
            variant="outlined"
            label={
              isGuest
                ? "Playing as Guest"
                : `Signed in as ${session.participant.username}`
            }
          />
        )}
      </Stack>

      {!session ? (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            Sign in to play online
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2.5 }}>
            Log in or register, or continue as a Guest. Guests play casual
            games.
          </Typography>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
            <Button
              component={NextLink}
              href="/login"
              variant="contained"
              size="large"
            >
              Log in or register
            </Button>
            <Button
              variant="outlined"
              size="large"
              onClick={continueAsGuest}
              disabled={guestBusy}
            >
              Play as Guest
            </Button>
          </Stack>
        </Paper>
      ) : (
        <Stack gap={3}>
          {activeGameId && (
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: 3,
                borderColor: "primary.main",
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                alignItems: { xs: "stretch", sm: "center" },
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Typography variant="h2" component="p">
                Your game is still running. Go back now, or you&apos;ll lose it
                by abandonment.
              </Typography>
              <Button
                component={NextLink}
                href={`/game?id=${encodeURIComponent(activeGameId)}`}
                variant="contained"
                size="large"
              >
                Return to your game
              </Button>
            </Paper>
          )}

          <ConnectionNote status={status} />
          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <PlayAFriend
            connection={connection}
            connected={connected}
            isGuest={isGuest}
          />

          <Box>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={effectiveRated ? "rated" : "casual"}
              onChange={(_, value: "rated" | "casual" | null) =>
                value && setRated(value === "rated")
              }
              disabled={seeking !== null}
              aria-label="Rated or Casual"
              sx={{ maxWidth: 360 }}
            >
              <ToggleButton value="casual" sx={gameTypeButtonSx}>
                Casual
              </ToggleButton>
              <ToggleButton
                value="rated"
                disabled={isGuest}
                aria-describedby="rated-note"
                sx={gameTypeButtonSx}
              >
                Rated
              </ToggleButton>
            </ToggleButtonGroup>
            <Typography
              id="rated-note"
              variant="body2"
              color="text.secondary"
              sx={{ mt: 1 }}
            >
              {isGuest
                ? "Rated games need an account. As a Guest you play casual games."
                : effectiveRated
                  ? "Rated games change both players' ratings."
                  : "Casual games never change a rating."}
            </Typography>
          </Box>

          {seeking && (
            <SeekingCard
              timeControl={seeking.timeControl}
              rated={seeking.rated}
              elapsedSeconds={
                queued
                  ? Math.max(0, Math.floor((now - queued.since) / 1000))
                  : 0
              }
              reconnecting={!connected}
              onCancel={cancel}
            />
          )}

          <TimeControlGrid
            selected={seeking?.timeControl ?? null}
            disabled={seeking !== null || !connected}
            onChoose={choose}
            ratings={ratings}
          />
        </Stack>
      )}
    </Box>
  );
}
