import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { useLiveGame } from "@/hooks/useLiveGame";
import { ApiError, fetchGameState, playAsGuest } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import ConnectionNote from "@/sections/lobby/connectionNote";
import GameView from "@/sections/game/GameView";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect, useState } from "react";

function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Paper
      variant="outlined"
      sx={{ maxWidth: 520, mx: "auto", mt: 4, p: 3, borderRadius: 3 }}
    >
      <Typography variant="h1" sx={{ mb: 1 }}>
        {title}
      </Typography>
      <Stack gap={2} alignItems="flex-start">
        {children}
      </Stack>
    </Paper>
  );
}

const lobbyButton = (
  <Button component={NextLink} href="/lobby" variant="contained">
    Back to the Lobby
  </Button>
);

/** Someone who is not a player opened the link: friendly, and the finished game can be reviewed. */
function NotAPlayer({ gameId }: { gameId: string }) {
  const [finished, setFinished] = useState<boolean | null>(null);
  useEffect(() => {
    fetchGameState(gameId)
      .then((game) => setFinished(game.status === "finished"))
      .catch(() => setFinished(false));
  }, [gameId]);

  return (
    <Notice title="This game is between two other players">
      <Typography color="text.secondary">
        {finished
          ? "You can look back at it in Analysis."
          : "Only the players can open a game that is still being played. Watching other people's games isn't available yet."}
      </Typography>
      <Stack direction="row" gap={1.5} flexWrap="wrap">
        {finished && (
          <Button
            component={NextLink}
            href={`/analysis?liveGameId=${encodeURIComponent(gameId)}`}
            variant="contained"
          >
            View in Analysis
          </Button>
        )}
        {finished ? (
          <Button component={NextLink} href="/lobby" variant="outlined">
            Back to the Lobby
          </Button>
        ) : (
          lobbyButton
        )}
      </Stack>
    </Notice>
  );
}

export default function GamePage() {
  const router = useRouter();
  const { signIn } = useSession();
  const id =
    router.isReady && typeof router.query.id === "string"
      ? router.query.id
      : null;
  const live = useLiveGame(id);
  const { state, status, session, ready } = live;
  const [guestError, setGuestError] = useState<string | null>(null);

  if (!router.isReady || !ready) return null;

  const title = <PageTitle title={`${BRAND_NAME} Game`} />;

  if (!id)
    return (
      <>
        {title}
        <Notice title="Game not found">
          <Typography color="text.secondary">
            This link has no game in it.
          </Typography>
          {lobbyButton}
        </Notice>
      </>
    );

  if (!session)
    return (
      <>
        {title}
        <Notice title="Sign in to join this game">
          <Typography color="text.secondary">
            Log in or continue as a Guest. Only the two players can open a live
            game.
          </Typography>
          {guestError && (
            <Typography color="error.main">{guestError}</Typography>
          )}
          <Stack direction="row" gap={1.5} flexWrap="wrap">
            <Button component={NextLink} href="/login" variant="contained">
              Log in or register
            </Button>
            <Button
              variant="outlined"
              onClick={async () => {
                try {
                  signIn(await playAsGuest());
                } catch (e) {
                  setGuestError(
                    e instanceof ApiError ? e.message : "Something went wrong."
                  );
                }
              }}
            >
              Play as Guest
            </Button>
          </Stack>
        </Notice>
      </>
    );

  if (state.phase === "error")
    return (
      <>
        {title}
        {state.errorCode === "not_a_player" ? (
          <NotAPlayer gameId={id} />
        ) : (
          <Notice title="Game not found">
            <Typography color="text.secondary">
              There is no game with this link. It may have been mistyped.
            </Typography>
            {lobbyButton}
          </Notice>
        )}
      </>
    );

  if (state.phase !== "ready")
    return (
      <>
        {title}
        <Box sx={{ maxWidth: 520, mx: "auto", mt: 4 }}>
          <ConnectionNote status={status} />
          <Typography color="text.secondary" role="status" sx={{ mt: 2 }}>
            Joining the game…
          </Typography>
        </Box>
      </>
    );

  return (
    <>
      {title}
      <GameView live={live} />
    </>
  );
}
