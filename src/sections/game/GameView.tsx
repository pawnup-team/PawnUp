import Panel from "@/components/Panel";
import ControlledBoard from "@/components/board/controlledBoard";
import { useLiveGame } from "@/hooks/useLiveGame";
import { useNow } from "@/hooks/useNow";
import { displayedClockMs, secondsUntil } from "@/lib/live/clock";
import { canMove, displayFen, lastMoveOf } from "@/lib/live/reducer";
import { gameOverSummary } from "@/lib/live/summary";
import { play } from "@/lib/sounds";
import { Color } from "@/types/enums";
import type { ColorCode, Players } from "@/types/live";
import { Square } from "chess.js";
import { useEffect, useRef, useState } from "react";
import GameOverPanel from "./GameOverPanel";
import MoveList from "./MoveList";
import PlayerBar from "./PlayerBar";
import ResignButton from "./ResignButton";

const nameOf = (players: Players | null, side: ColorCode): string =>
  (side === "w" ? players?.white : players?.black)?.username ?? "Guest";

/** A registered user's profile username; Guests have no profile, so no link. */
const profileOf = (players: Players | null, side: ColorCode): string | null => {
  const player = side === "w" ? players?.white : players?.black;
  return player && !player.isGuest ? (player.username ?? null) : null;
};

/** The Live Game screen: board, both Clocks, moves, status, Resign, and the end-of-game panel. */
export default function GameView({
  live,
}: {
  live: ReturnType<typeof useLiveGame>;
}) {
  const { state, status, playMove, resign, dismissNotice, offsetMs } = live;
  const now = useNow(100);
  const offset = offsetMs();
  const color: ColorCode = state.color ?? "w";
  const opponent: ColorCode = color === "w" ? "b" : "w";
  const finished = state.status === "finished";
  const connected = status === "connected";
  const myTurn = !finished && state.sideToMove === color;

  // the board's width, so square labels and move icons scale with it
  const boardBox = useRef<HTMLDivElement>(null);
  const [boardSize, setBoardSize] = useState(400);
  // the notice goes by itself after a few seconds
  useEffect(() => {
    if (!state.notice) return;
    const timer = setTimeout(dismissNotice, 4000);
    return () => clearTimeout(timer);
  }, [state.notice, dismissNotice]);

  useEffect(() => {
    const el = boardBox.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setBoardSize(el.clientWidth));
    observer.observe(el);
    setBoardSize(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  // When the server refuses our move the board snaps back; if that happens while the piece is
  // still sliding, react-chessboard can leave a stale piece layer over the square and block the
  // next click. A fresh board after every rejection avoids it (and clears any selection).
  const [boardKey, setBoardKey] = useState(0);
  useEffect(() => {
    if (state.notice) setBoardKey((k) => k + 1);
  }, [state.notice]);

  // a sound for every move the server confirms (not for the game we just loaded)
  const seenMoves = useRef<number | null>(null);
  useEffect(() => {
    const count = state.moves.length;
    if (seenMoves.current !== null && count === seenMoves.current + 1)
      play(state.moves[count - 1].san.includes("x") ? "capture" : "move");
    seenMoves.current = count;
  }, [state.moves]);

  const bar = (side: ColorCode) => (
    <PlayerBar
      name={nameOf(state.players, side)}
      colorLabel={side === "w" ? "White" : "Black"}
      clockMs={displayedClockMs(state, side, now, offset)}
      running={!finished && state.sideToMove === side}
      isYou={side === color}
      profile={profileOf(state.players, side)}
    />
  );

  const absence = state.opponentAbsence;
  const status_ = finished
    ? "Game over"
    : !connected
      ? "Reconnecting…"
      : myTurn
        ? "Your move"
        : "Opponent's move";

  const last = lastMoveOf(state);
  const summary =
    finished && state.result && state.termination
      ? gameOverSummary(state.result, state.termination, state.color)
      : null;

  const hasBanner = !connected || state.needsSync || (!!absence && !finished);
  const banners = (
    <div className="flex flex-col gap-3" aria-live="polite">
      {!connected && (
        <div className="alert alert-soft alert-info">
          {status === "waking"
            ? "Waking the server. This can take up to a minute."
            : "Reconnecting… The board is read-only until the game is back."}
        </div>
      )}
      {connected && state.needsSync && (
        <div className="alert alert-soft alert-info">Syncing the game…</div>
      )}
      {absence && !finished && (
        <div className="alert alert-soft alert-warning">
          <span>
            Your opponent disconnected. They lose by abandonment in{" "}
            <strong className="tabular">
              {secondsUntil(absence.deadline, now, offset)} s
            </strong>{" "}
            unless they return.
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="pu-enter mx-auto grid max-w-[1280px] grid-cols-1 items-start justify-center gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
      <div>
        {hasBanner && <div className="mb-3">{banners}</div>}
        {bar(opponent)}
        {/* The frame is padding on a wrapper, so the measured board box keeps its own width.
            Box-shadow only: no transform or filter may sit above the board. */}
        <div
          className={`mx-auto w-full rounded-[3px] p-[5px] md:w-[min(100%,calc(100dvh-210px))] ${
            myTurn ? "bg-primary" : "bg-base-300"
          }`}
        >
          <div ref={boardBox} className="w-full overflow-hidden rounded-[3px]">
            <ControlledBoard
              key={boardKey}
              id="LiveGameBoard"
              fen={displayFen(state)}
              orientation={color === "b" ? Color.Black : Color.White}
              canMove={canMove(state) && connected ? (color as Color) : false}
              onMove={playMove}
              boardSize={boardSize}
              lastMove={last as { from: Square; to: Square } | undefined}
            />
          </div>
        </div>
        {bar(color)}
      </div>

      <div className="flex flex-col gap-4">
        <div
          role="status"
          className={`hidden items-center gap-3 rounded-box bg-base-100 px-4 py-3 ring-2 md:flex ${
            myTurn ? "text-accent ring-accent" : "ring-transparent"
          }`}
        >
          <span
            aria-hidden
            className={`size-2.5 flex-none rounded-full ${
              finished
                ? "bg-base-content/30"
                : connected
                  ? myTurn
                    ? "bg-current"
                    : "bg-warning"
                  : "bg-error"
            }`}
          />
          <p className="font-display text-base font-bold">{status_}</p>
        </div>

        {summary && state.gameId && (
          <GameOverPanel
            gameId={state.gameId}
            summary={summary}
            color={state.color}
            ratingChanges={state.ratingChanges}
            names={{
              white: nameOf(state.players, "w"),
              black: nameOf(state.players, "b"),
            }}
          />
        )}

        <Panel className="p-4 sm:p-4">
          <h2 className="mb-2 hidden text-base font-bold md:block">Moves</h2>
          <div className="hidden md:block">
            <MoveList moves={state.moves} layout="list" />
          </div>
          <div className="md:hidden">
            <MoveList moves={state.moves} layout="strip" />
          </div>
        </Panel>

        {!finished && (
          <div className="flex flex-col gap-3">
            <p role="status" className="text-center font-semibold md:hidden">
              {status_}
            </p>
            <ResignButton onResign={resign} disabled={!connected} />
          </div>
        )}
      </div>

      {state.notice && (
        <div className="toast toast-top toast-center z-50">
          <div role="status" className="alert">
            <span>{state.notice}</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="Dismiss"
              onClick={dismissNotice}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
