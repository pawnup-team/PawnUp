"use client";

import Panel from "@/components/Panel";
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
import NextLink from "next/link";
import { useRouter } from "@/hooks/useRouter";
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

  const waking = (
    <div role="status" className="alert alert-soft alert-info mb-2">
      Waking the server. The free host sleeps when idle and can take up to a
      minute to start.
    </div>
  );

  return (
    <div className="mx-auto max-w-lg sm:py-6">
      <PageTitle title={`${BRAND_NAME} invite`} />

      {loadFailed && (
        <div role="alert" className="alert alert-soft alert-error mb-4">
          Could not load this invite. Try again in a moment.
        </div>
      )}

      {screen === "loading" && !loadFailed && (
        <div aria-busy="true" className="flex flex-col gap-2">
          {slow && waking}
          <div className="skeleton h-16 w-full" />
          <div className="skeleton h-36 w-full" />
        </div>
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
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              className="btn btn-primary"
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
            </button>
            <NextLink href="/lobby" className="btn btn-ghost">
              Back to the Lobby
            </NextLink>
          </div>
        </Message>
      )}

      {open &&
        (screen === "sign_in" ||
          screen === "needs_account" ||
          screen === "accept") && (
          <Panel enter highlight className="text-center sm:p-8">
            <h1 className="mb-1 text-2xl font-extrabold sm:text-3xl">
              {inviteHeadline(open)}
            </h1>
            <p className="mb-5 text-base-content/70">
              {describeTimeControl(open.timeControl)} per side.{" "}
              {open.rated
                ? "Rated: the result changes both players' ratings."
                : "Casual: no rating changes."}
            </p>

            {error && (
              <div role="alert" className="alert alert-soft alert-error mb-4">
                {error}
              </div>
            )}

            {screen === "accept" && (
              <div className="flex flex-col gap-3">
                <ConnectionNote status={status} />
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={accept}
                  disabled={status !== "connected" || accepting}
                >
                  {accepting ? "Starting the game…" : "Accept"}
                </button>
              </div>
            )}

            {screen === "sign_in" && (
              <>
                <p className="mb-3">
                  {open.rated
                    ? "A rated game needs an account. Log in or register, then accept."
                    : "Log in or register, or play as a Guest, then accept."}
                </p>
                <div className="flex flex-col justify-center gap-3 sm:flex-row">
                  <NextLink href={loginHref} className="btn btn-primary btn-lg">
                    Log in or register
                  </NextLink>
                  {!open.rated && (
                    <button
                      type="button"
                      className="btn btn-outline btn-lg"
                      onClick={continueAsGuest}
                      disabled={guestBusy}
                    >
                      Play as Guest
                    </button>
                  )}
                </div>
              </>
            )}

            {screen === "needs_account" && (
              <>
                <p className="mb-3">
                  You are playing as a Guest, and a rated game needs an account.
                  Log in or register to accept it.
                </p>
                <NextLink href={loginHref} className="btn btn-primary btn-lg">
                  Log in or register
                </NextLink>
              </>
            )}
          </Panel>
        )}
    </div>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel enter className="text-center sm:p-8">
      <h1 className="mb-2 text-2xl font-extrabold sm:text-3xl">{title}</h1>
      <div className="text-base-content/70">{children}</div>
      {!title.startsWith("This is your own") && (
        <NextLink href="/lobby" className="btn btn-outline mt-4">
          Go to the Lobby
        </NextLink>
      )}
    </Panel>
  );
}
