import type {
  RatingChanges,
  ClockMs,
  ColorCode,
  GameState,
  MoveInfo,
  MoveRejectReason,
  Players,
  ServerMessage,
} from "@/types/live";
import { Chess } from "chess.js";

/**
 * The client's picture of one Live Game. The server owns it: `fen`, `moves`, `clock`, `result`
 * and `termination` only ever come from server messages. The one thing the client adds is
 * `pending`, the player's own move shown at once and dropped (or confirmed) by the server's reply.
 */
export interface LiveGameState {
  gameId: string | null;
  /** empty: nothing asked for; loading: waiting for the first game_state; error: see errorCode */
  phase: "empty" | "loading" | "ready" | "error";
  errorCode: LoadErrorCode | null;
  fen: string;
  moves: MoveInfo[];
  clock: ClockMs;
  /** the server's clock reading that `clock` was true at (epoch ms) */
  serverTime: number;
  sideToMove: ColorCode;
  status: "live" | "finished";
  players: Players | null;
  timeControl: string | null;
  rated: boolean;
  /** which side this client plays */
  color: ColorCode | null;
  result: string | null;
  termination: string | null;
  ratingChanges: RatingChanges | null;
  /** the opponent is away and loses by abandonment at this serverTime */
  opponentAbsence: { deadline: number } | null;
  pending: { uci: string; fen: string } | null;
  notice: string | null;
  /** our picture may be stale (a gap in the moves, or the connection dropped): until the next
   * game_state arrives nobody may move and the hook asks the server for the whole game */
  needsSync: boolean;
}

export type LoadErrorCode = "not_a_player" | "unknown_game" | "bad_game_id";
const LOAD_ERRORS: readonly string[] = [
  "not_a_player",
  "unknown_game",
  "bad_game_id",
];

export type LiveGameAction =
  | ServerMessage
  | { type: "watch"; gameId: string }
  | { type: "optimistic_move"; uci: string }
  | { type: "connection_lost" }
  | { type: "dismiss_notice" };

const START_FEN = new Chess().fen();

export const initialLiveGame: LiveGameState = {
  gameId: null,
  phase: "empty",
  errorCode: null,
  fen: START_FEN,
  moves: [],
  clock: { white: 0, black: 0 },
  serverTime: 0,
  sideToMove: "w",
  status: "live",
  players: null,
  timeControl: null,
  rated: false,
  color: null,
  result: null,
  termination: null,
  ratingChanges: null,
  opponentAbsence: null,
  pending: null,
  notice: null,
  needsSync: false,
};

export const rejectionNotice = (reason: MoveRejectReason): string =>
  ({
    illegal: "That move isn't legal.",
    not_your_turn: "It isn't your turn.",
    malformed: "That move couldn't be read.",
    game_finished: "The game is already over.",
  })[reason];

const fromGameState = (
  state: LiveGameState,
  game: GameState
): LiveGameState => ({
  ...state,
  gameId: game.gameId,
  phase: "ready",
  errorCode: null,
  fen: game.fen,
  moves: game.moves,
  clock: game.clock,
  serverTime: game.serverTime,
  sideToMove: game.sideToMove,
  status: game.status,
  players: game.players,
  timeControl: game.timeControl,
  rated: game.rated,
  color: game.color ?? state.color,
  result: game.result,
  termination: game.termination,
  opponentAbsence: null,
  pending: null,
  needsSync: false,
});

const sideToMoveOf = (fen: string): ColorCode =>
  fen.split(" ")[1] === "b" ? "b" : "w";

/** (state, server message or local action) -> state. Pure: no clock, no network. */
export function reduceLiveGame(
  state: LiveGameState,
  action: LiveGameAction
): LiveGameState {
  if (action.type === "watch")
    return { ...initialLiveGame, gameId: action.gameId, phase: "loading" };
  if (action.type === "dismiss_notice") return { ...state, notice: null };
  if (action.type === "connection_lost")
    return state.phase === "ready" ? { ...state, needsSync: true } : state;

  if (action.type === "optimistic_move") {
    if (!canMove(state)) return state;
    const chess = new Chess(state.fen);
    try {
      chess.move({
        from: action.uci.slice(0, 2),
        to: action.uci.slice(2, 4),
        promotion: action.uci[4],
      });
    } catch {
      return state; // not legal here; the board only ever offers legal moves, so this is a stray call
    }
    return { ...state, pending: { uci: action.uci, fen: chess.fen() } };
  }

  // Everything below is a server message. Ignore any that belongs to another game.
  if (action.type === "game_start") {
    if (state.gameId !== null && state.gameId !== action.gameId) return state;
    return fromGameState(state, { ...action.game, color: action.color });
  }
  if (action.type === "error") {
    if (state.phase === "loading" && LOAD_ERRORS.includes(action.code))
      return {
        ...state,
        phase: "error",
        errorCode: action.code as LoadErrorCode,
      };
    return state;
  }
  if (!("gameId" in action) || action.gameId !== state.gameId) return state;

  switch (action.type) {
    case "game_state":
      return fromGameState(state, action);

    case "move": {
      if (state.phase !== "ready" || state.status !== "live") return state;
      const expected = state.moves.length + 1;
      if (action.ply < expected) return state; // already applied: a duplicate or a late echo
      if (action.ply > expected) return { ...state, needsSync: true }; // we missed one
      return {
        ...state,
        moves: [
          ...state.moves,
          { ply: action.ply, uci: action.uci, san: action.san },
        ],
        fen: action.fen,
        clock: action.clock,
        serverTime: action.serverTime,
        sideToMove: sideToMoveOf(action.fen),
        // our own move confirmed, or the opponent's arrived instead: either way drop the guess
        pending: null,
      };
    }

    case "move_rejected":
      return {
        ...state,
        pending: null,
        notice: rejectionNotice(action.reason),
      };

    case "opponent_disconnected":
      return {
        ...state,
        opponentAbsence: { deadline: action.abandonmentDeadline },
      };

    case "opponent_reconnected":
      return { ...state, opponentAbsence: null };

    case "game_over":
      // exactly one Result and Termination per game (R4): the first one wins
      if (state.status === "finished") return state;
      return {
        ...state,
        status: "finished",
        result: action.result,
        termination: action.termination,
        ratingChanges: action.ratingChanges,
        opponentAbsence: null,
        pending: null,
      };

    default:
      return state;
  }
}

/** The position to draw: the player's move already made, if it is waiting for the server. */
export const displayFen = (state: LiveGameState): string =>
  state.pending?.fen ?? state.fen;

export const lastMoveOf = (
  state: LiveGameState
): { from: string; to: string } | undefined => {
  const uci = state.pending?.uci ?? state.moves.at(-1)?.uci;
  return uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : undefined;
};

/** Whether this client may move now (UX only: the server decides). */
export const canMove = (state: LiveGameState): boolean =>
  state.phase === "ready" &&
  state.status === "live" &&
  state.color !== null &&
  state.color === state.sideToMove &&
  state.pending === null &&
  !state.needsSync;
