"use client";

import Panel from "@/components/Panel";
import PageHeader from "@/components/PageHeader";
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
import NextLink from "next/link";
import { useNav } from "@/hooks/useRouter";
import { useCallback, useEffect, useRef, useState } from "react";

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
  const router = useNav();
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

  const cta = (
    <Panel
      enter
      highlight
      className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:p-6"
    >
      <div className="flex-1">
        <h2 className="text-xl font-bold">Sign in to pick a game</h2>
        <p className="mt-1 text-base-content/70">
          Guests play casual games straight away. Register for rated games, a
          rating and a spot on the leaderboard.
        </p>
        {error && (
          <div role="alert" className="alert alert-soft alert-error mt-3">
            {error}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn btn-primary"
          onClick={continueAsGuest}
          disabled={guestBusy}
        >
          Play as Guest
        </button>
        <NextLink href="/login" className="btn btn-outline">
          Log in or register
        </NextLink>
      </div>
    </Panel>
  );

  return (
    <div className="pu-enter mx-auto max-w-3xl sm:py-4">
      <PageHeader
        title="Lobby"
        subtitle="Pick a time control and we find you an opponent."
      >
        {session && (
          <span className="badge badge-outline badge-lg">
            {isGuest
              ? "Playing as Guest"
              : `Signed in as ${session.participant.username}`}
          </span>
        )}
      </PageHeader>

      {!session ? (
        <>
          {cta}
          {/* a look at what is on offer: the real list, switched off until you sign in */}
          <div
            aria-hidden="true"
            className="pointer-events-none opacity-60 select-none"
          >
            <TimeControlGrid selected={null} disabled onChoose={() => {}} />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4 empty:hidden">
            {activeGameId && (
              <Panel
                highlight
                className="flex flex-col items-center gap-4 text-center"
              >
                <p className="text-lg font-bold">
                  Your game is still running. Go back now, or you&apos;ll lose
                  it by abandonment.
                </p>
                <NextLink
                  href={`/game?id=${encodeURIComponent(activeGameId)}`}
                  className="btn btn-primary btn-lg"
                >
                  Return to your game
                </NextLink>
              </Panel>
            )}

            <ConnectionNote status={status} />
            {error && (
              <div role="alert" className="alert alert-soft alert-error">
                <span className="flex-1">{error}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  aria-label="Dismiss"
                  onClick={() => setError(null)}
                >
                  ✕
                </button>
              </div>
            )}
          </div>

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

          <div>
            <div
              role="group"
              aria-label="Rated or Casual"
              className="join w-full max-w-sm"
            >
              {(["casual", "rated"] as const).map((kind) => {
                const on = (effectiveRated ? "rated" : "casual") === kind;
                const unavailable = kind === "rated" && isGuest;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={on}
                    aria-describedby={
                      kind === "rated" ? "rated-note" : undefined
                    }
                    disabled={seeking !== null || unavailable}
                    onClick={() => setRated(kind === "rated")}
                    className={`btn join-item flex-1 ${
                      on ? "btn-primary" : "btn-outline"
                    } ${unavailable ? "border-dashed" : ""}`}
                  >
                    {kind === "casual" ? "Casual" : "Rated"}
                  </button>
                );
              })}
            </div>
            <p id="rated-note" className="mt-2 text-sm text-base-content/70">
              {isGuest
                ? "Rated games need an account. As a Guest you play casual games."
                : effectiveRated
                  ? "Rated games change both players' ratings."
                  : "Casual games never change a rating."}
            </p>
          </div>

          <TimeControlGrid
            selected={seeking?.timeControl ?? null}
            disabled={seeking !== null || !connected}
            onChoose={choose}
            ratings={ratings}
          />

          <PlayAFriend
            connection={connection}
            connected={connected}
            isGuest={isGuest}
          />
        </div>
      )}
    </div>
  );
}
