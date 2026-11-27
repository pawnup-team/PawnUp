import ControlledBoard from "@/components/board/controlledBoard";
import { useLiveGame } from "@/hooks/useLiveGame";
import { useNow } from "@/hooks/useNow";
import { displayedClockMs, secondsUntil } from "@/lib/live/clock";
import { canMove, displayFen, lastMoveOf } from "@/lib/live/reducer";
import { gameOverSummary } from "@/lib/live/summary";
import { play } from "@/lib/sounds";
import { Color } from "@/types/enums";
import type { ColorCode, Players } from "@/types/live";
import { Alert, Box, Paper, Snackbar, Stack, Typography } from "@mui/material";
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
    <Stack gap={1.5} aria-live="polite">
      {!connected && (
        <Alert severity="info" variant="outlined">
          {status === "waking"
            ? "Waking the server. This can take up to a minute."
            : "Reconnecting… The board is read-only until the game is back."}
        </Alert>
      )}
      {connected && state.needsSync && (
        <Alert severity="info" variant="outlined">
          Syncing the game…
        </Alert>
      )}
      {absence && !finished && (
        <Alert severity="warning" variant="outlined">
          Your opponent disconnected. They lose by abandonment in{" "}
          <strong className="tabular">
            {secondsUntil(absence.deadline, now, offset)} s
          </strong>{" "}
          unless they return.
        </Alert>
      )}
    </Stack>
  );

  return (
    <Box
      sx={{
        maxWidth: 1080,
        mx: "auto",
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: "minmax(0, 640px) minmax(280px, 360px)",
        },
        columnGap: 4,
        rowGap: 2,
        justifyContent: "center",
        alignItems: "start",
      }}
    >
      <Box>
        {hasBanner && <Box sx={{ mb: 1.5 }}>{banners}</Box>}
        {bar(opponent)}
        <Box
          ref={boardBox}
          sx={{
            width: { xs: "100%", md: "min(100%, calc(100dvh - 250px))" },
            mx: "auto",
          }}
        >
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
        </Box>
        {bar(color)}
      </Box>

      <Stack gap={2}>
        <Typography
          variant="h2"
          component="p"
          role="status"
          sx={{ display: { xs: "none", md: "block" } }}
        >
          {status_}
        </Typography>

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

        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
          <Typography
            variant="subtitle2"
            sx={{ mb: 0.5, display: { xs: "none", md: "block" } }}
          >
            Moves
          </Typography>
          <Box sx={{ display: { xs: "none", md: "block" } }}>
            <MoveList moves={state.moves} layout="list" />
          </Box>
          <Box sx={{ display: { xs: "block", md: "none" } }}>
            <MoveList moves={state.moves} layout="strip" />
          </Box>
        </Paper>

        {!finished && (
          <Stack gap={1.5}>
            <Typography
              variant="subtitle1"
              role="status"
              sx={{ display: { md: "none" }, textAlign: "center" }}
            >
              {status_}
            </Typography>
            <ResignButton onResign={resign} disabled={!connected} />
          </Stack>
        )}
      </Stack>

      <Snackbar
        open={!!state.notice}
        autoHideDuration={4000}
        onClose={dismissNotice}
        message={state.notice}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      />
    </Box>
  );
}
