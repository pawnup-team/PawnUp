import {
  LiveGameState,
  initialLiveGame,
  reduceLiveGame,
} from "@/lib/live/reducer";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { useLiveConnection } from "./useLiveConnection";

// how long our own move may stay unanswered before we ask the server for the whole game again
const PENDING_RESYNC_MS = 5_000;

/**
 * One Live Game as the page sees it: joins the game, feeds every server message to the pure
 * reducer, and offers move / resign. The server stays the authority: `playMove` only sends the
 * move and shows it at once; the reply confirms or reverts it.
 */
export function useLiveGame(gameId: string | null) {
  const { connection, status, session, ready } = useLiveConnection();
  const [state, dispatch] = useReducer(reduceLiveGame, initialLiveGame);
  const stateRef = useRef<LiveGameState>(state);
  stateRef.current = state;

  useEffect(() => {
    if (!gameId || !ready || !session) return;
    dispatch({ type: "watch", gameId });
    const unsubscribe = connection.subscribe(dispatch);
    connection.joinGame(gameId); // sent now if connected, and again after every reconnection
    return () => {
      unsubscribe();
      connection.leaveGame();
    };
  }, [connection, gameId, ready, session]);

  // the socket dropped: our picture is stale until the server sends the whole game again
  useEffect(() => {
    if (status !== "connected" && state.phase === "ready")
      dispatch({ type: "connection_lost" });
  }, [status, state.phase]);

  // a gap in the moves, or our move never answered: take the whole game from the server again
  useEffect(() => {
    if (!gameId) return;
    if (state.needsSync) {
      connection.joinGame(gameId);
      return;
    }
    if (!state.pending) return;
    const timer = setTimeout(
      () => connection.joinGame(gameId),
      PENDING_RESYNC_MS
    );
    return () => clearTimeout(timer);
  }, [connection, gameId, state.needsSync, state.pending]);

  const playMove = useCallback(
    (uci: string): boolean => {
      if (!gameId) return false;
      const guess = reduceLiveGame(stateRef.current, {
        type: "optimistic_move",
        uci,
      });
      if (!guess.pending) return false; // not our turn, or not a legal move here
      if (!connection.send({ type: "move", gameId, uci })) return false;
      dispatch({ type: "optimistic_move", uci });
      return true;
    },
    [connection, gameId]
  );

  const resign = useCallback(() => {
    if (gameId) connection.send({ type: "resign", gameId });
  }, [connection, gameId]);

  return {
    state,
    status,
    session,
    ready,
    playMove,
    resign,
    dismissNotice: () => dispatch({ type: "dismiss_notice" }),
    offsetMs: connection.getOffsetMs,
  };
}
