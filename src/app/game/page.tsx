"use client";

import Panel from "@/components/Panel";
import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { useLiveGame } from "@/hooks/useLiveGame";
import { ApiError, fetchGameState, playAsGuest } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import ConnectionNote from "@/sections/lobby/connectionNote";
import GameView from "@/sections/game/GameView";
import NextLink from "next/link";
import { useRouter } from "@/hooks/useRouter";
import { ReactNode, useEffect, useState } from "react";

function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Panel enter highlight className="mx-auto mt-8 max-w-lg text-center">
      <h1 className="mb-2 text-2xl font-extrabold">{title}</h1>
      <div className="flex flex-col items-center gap-4">{children}</div>
    </Panel>
  );
}

const lobbyButton = (
  <NextLink href="/lobby" className="btn btn-primary">
    Back to the Lobby
  </NextLink>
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
      <p className="text-base-content/70">
        {finished
          ? "You can look back at it in Analysis."
          : "Only the players can open a game that is still being played. Watching other people's games isn't available yet."}
      </p>
      <div className="flex flex-wrap gap-3">
        {finished && (
          <NextLink
            href={`/analysis?liveGameId=${encodeURIComponent(gameId)}`}
            className="btn btn-primary"
          >
            View in Analysis
          </NextLink>
        )}
        {finished ? (
          <NextLink href="/lobby" className="btn btn-outline">
            Back to the Lobby
          </NextLink>
        ) : (
          lobbyButton
        )}
      </div>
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
          <p className="text-base-content/70">This link has no game in it.</p>
          {lobbyButton}
        </Notice>
      </>
    );

  if (!session)
    return (
      <>
        {title}
        <Notice title="Sign in to join this game">
          <p className="text-base-content/70">
            Log in or continue as a Guest. Only the two players can open a live
            game.
          </p>
          {guestError && <p className="text-error">{guestError}</p>}
          <div className="flex flex-wrap gap-3">
            <NextLink href="/login" className="btn btn-primary">
              Log in or register
            </NextLink>
            <button
              type="button"
              className="btn btn-outline"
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
            </button>
          </div>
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
            <p className="text-base-content/70">
              There is no game with this link. It may have been mistyped.
            </p>
            {lobbyButton}
          </Notice>
        )}
      </>
    );

  if (state.phase !== "ready")
    return (
      <>
        {title}
        <div className="mx-auto mt-8 max-w-lg">
          <ConnectionNote status={status} />
          <p role="status" className="mt-4 text-base-content/70">
            Joining the game…
          </p>
        </div>
      </>
    );

  return (
    <>
      {title}
      <GameView live={live} />
    </>
  );
}
