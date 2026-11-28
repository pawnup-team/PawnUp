import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { useLiveConnection } from "@/hooks/useLiveConnection";
import { useSession } from "@/hooks/useSession";
import { ApiError, fetchChallenge, playAsGuest } from "@/lib/api";
import {
  CHALLENGE_ERROR_CODES,
  ChallengeInfo,
  challengeErrorMessage,
  challengeLink,
  challengeScreen,
  inviteHeadline,
  recentCreated,
} from "@/lib/challenge";
import { shareOrCopy } from "@/lib/share";
import { describeTimeControl } from "@/lib/timeControls";
import ConnectionNote from "@/sections/lobby/connectionNote";
import {
  Alert,
  Box,
  Button,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect, useState } from "react";

const SLOW_MS = 2500;

/** /challenge?id=…: the page a Challenge link (an invite link) opens. */
export default function ChallengePage() {
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const { connection, status, session, ready } = useLiveConnection();
  const { signIn } = useSession();
  const [info, setInfo] = useState<ChallengeInfo | null | "not_found">(null);
  const [slow, setSlow] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!router.isReady) return;
    if (!id) return setInfo("not_found");
    let stale = false;
    setInfo(null);
    const timer = setTimeout(() => !stale && setSlow(true), SLOW_MS);
    fetchChallenge(id)
      .then((found) => !stale && setInfo(found))
      .catch((e) => {
        if (stale) return;
        if (e instanceof ApiError && e.status === 404) setInfo("not_found");
        else setLoadFailed(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [router.isReady, id]);

  useEffect(
    () =>
      connection.subscribe((message) => {
        if (message.type === "game_start") {
          router.push({ pathname: "/game", query: { id: message.gameId } });
        } else if (
          message.type === "error" &&
          CHALLENGE_ERROR_CODES.includes(message.code)
        ) {
          setAccepting(false);
          setError(challengeErrorMessage(message.code, message.message));
          if (id)
            fetchChallenge(id)
              .then(setInfo)
              .catch(() => {}); // it may have closed
        }
      }),
    [connection, router, id]
  );

  const accept = () => {
    if (!id) return;
    setError(null);
    if (!connection.send({ type: "accept_challenge", challengeId: id })) {
      setError("Not connected yet. Try again in a moment.");
      return;
    }
    setAccepting(true);
  };

  const continueAsGuest = async () => {
    setGuestBusy(true);
    setError(null);
    try {
      signIn(await playAsGuest()); // stays on this page, now signed in
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setGuestBusy(false);
    }
  };

  const here = id ? `/challenge?id=${encodeURIComponent(id)}` : "/lobby";
  const loginHref = `/login?next=${encodeURIComponent(here)}`;
  const screen =
    !ready || loadFailed
      ? "loading"
      : challengeScreen({
          info,
          signedIn: session !== null,
          isGuest: session?.participant.is_guest ?? false,
          createdHere: id !== null && recentCreated().includes(id),
        });
  const open = info && info !== "not_found" ? info : null;

  return (
    <Box sx={{ maxWidth: 560, mx: "auto", py: { xs: 1, sm: 4 } }}>
      <PageTitle title={`${BRAND_NAME} invite`} />

      {loadFailed && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Could not load this invite. Try again in a moment.
        </Alert>
      )}

      {screen === "loading" && !loadFailed && (
        <Box aria-busy="true">
          {slow && (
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
          <Skeleton height={64} />
          <Skeleton height={140} />
        </Box>
      )}

      {screen === "not_found" && (
        <Message title="This invite link doesn't exist">
          Check the link, or ask your friend to send a new one.
        </Message>
      )}

      {screen === "unavailable" && (
        <Message title="This invite is no longer available">
          It was cancelled, it expired, or your friend left the page. Ask them
          for a new link.
        </Message>
      )}

      {screen === "taken" && (
        <Message title="Someone already accepted this invite">
          Each invite link starts one game. Ask your friend for a new one.
        </Message>
      )}

      {open && screen === "own" && (
        <Message title="This is your own invite">
          Share this link with a friend. The game starts when they accept.
          <Stack direction="row" gap={1} sx={{ mt: 2 }}>
            <Button
              variant="contained"
              onClick={async () =>
                setCopied(
                  (await shareOrCopy(
                    challengeLink(window.location.origin, open.challengeId),
                    "Play chess with me on PawnUp"
                  )) === "copied"
                )
              }
            >
              {copied ? "Copied" : "Share link"}
            </Button>
            <Button component={NextLink} href="/lobby" variant="text">
              Back to the Lobby
            </Button>
          </Stack>
        </Message>
      )}

      {open &&
        (screen === "sign_in" ||
          screen === "needs_account" ||
          screen === "accept") && (
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h1" sx={{ mb: 0.5 }}>
              {inviteHeadline(open)}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2.5 }}>
              {describeTimeControl(open.timeControl)} per side.{" "}
              {open.rated
                ? "Rated: the result changes both players' ratings."
                : "Casual: no rating changes."}
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            {screen === "accept" && (
              <Stack gap={1.5}>
                <ConnectionNote status={status} />
                <Button
                  variant="contained"
                  size="large"
                  onClick={accept}
                  disabled={status !== "connected" || accepting}
                >
                  {accepting ? "Starting the game…" : "Accept"}
                </Button>
              </Stack>
            )}

            {screen === "sign_in" && (
              <>
                <Typography sx={{ mb: 1.5 }}>
                  {open.rated
                    ? "A rated game needs an account. Log in or register, then accept."
                    : "Log in or register, or play as a Guest, then accept."}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
                  <Button
                    component={NextLink}
                    href={loginHref}
                    variant="contained"
                    size="large"
                  >
                    Log in or register
                  </Button>
                  {!open.rated && (
                    <Button
                      variant="outlined"
                      size="large"
                      onClick={continueAsGuest}
                      disabled={guestBusy}
                    >
                      Play as Guest
                    </Button>
                  )}
                </Stack>
              </>
            )}

            {screen === "needs_account" && (
              <>
                <Typography sx={{ mb: 1.5 }}>
                  You are playing as a Guest, and a rated game needs an account.
                  Log in or register to accept it.
                </Typography>
                <Button
                  component={NextLink}
                  href={loginHref}
                  variant="contained"
                  size="large"
                >
                  Log in or register
                </Button>
              </>
            )}
          </Paper>
        )}
    </Box>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
      <Typography variant="h1" sx={{ mb: 1 }}>
        {title}
      </Typography>
      <Typography component="div" color="text.secondary">
        {children}
      </Typography>
      {!title.startsWith("This is your own") && (
        <Button
          component={NextLink}
          href="/lobby"
          variant="outlined"
          sx={{ mt: 2 }}
        >
          Go to the Lobby
        </Button>
      )}
    </Paper>
  );
}
