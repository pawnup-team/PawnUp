/**
 * The WebSocket contract, client side. The source of truth is
 * backend/pawnup/adapters/ws/messages.py; src/lib/live/contract.test.ts reads that file and
 * fails if the message names, their fields or PING_INTERVAL_MS drift apart from this one.
 *
 * Colors are "w" / "b", times are milliseconds, `serverTime` is epoch milliseconds.
 */

export type ColorCode = "w" | "b";

/** Clients send `ping` this often; Render counts socket traffic as activity. */
export const PING_INTERVAL_MS = 25_000;

export interface ParticipantInfo {
  id: string;
  isGuest: boolean;
  username: string | null;
}

export interface ClockMs {
  white: number;
  black: number;
}

export interface Players {
  white: ParticipantInfo;
  black: ParticipantInfo;
}

export interface MoveInfo {
  ply: number; // 1 = White's first move
  uci: string;
  san: string;
}

// ---- client -> server ----------------------------------------------------------------

export type ClientMessage =
  | { type: "auth"; token: string }
  | { type: "seek"; timeControl: string; rated: boolean }
  | { type: "cancel_seek" }
  | { type: "join_game"; gameId: string }
  | { type: "move"; gameId: string; uci: string }
  | { type: "resign"; gameId: string }
  | { type: "ping" }
  | { type: "create_challenge"; timeControl: string; rated: boolean }
  | { type: "cancel_challenge" }
  | { type: "accept_challenge"; challengeId: string };

// ---- server -> client ----------------------------------------------------------------

export interface GameState {
  type: "game_state";
  gameId: string;
  fen: string;
  moves: MoveInfo[];
  clock: ClockMs;
  serverTime: number;
  status: "live" | "finished";
  sideToMove: ColorCode;
  players: Players;
  timeControl: string;
  rated: boolean;
  result: string | null;
  termination: string | null;
  color: ColorCode | null;
}

export type MoveRejectReason =
  | "malformed"
  | "illegal"
  | "not_your_turn"
  | "game_finished";

/** One side's Rating before and after a rated game; `provisional` is of the new Rating. */
export interface SideRatingChange {
  before: number;
  after: number;
  provisional: boolean;
}

/** Sent with game_over for a rated game between two users (R1); null otherwise. */
export interface RatingChanges {
  white: SideRatingChange;
  black: SideRatingChange;
}

export type ServerMessage =
  | {
      type: "auth_ok";
      participant: ParticipantInfo;
      activeGameId: string | null;
    }
  | { type: "seek_queued"; timeControl: string; rated: boolean }
  | { type: "seek_cancelled" }
  | { type: "game_start"; gameId: string; color: ColorCode; game: GameState }
  | GameState
  | {
      type: "move";
      gameId: string;
      ply: number;
      uci: string;
      san: string;
      fen: string;
      clock: ClockMs;
      serverTime: number;
    }
  | { type: "move_rejected"; gameId: string; reason: MoveRejectReason }
  | {
      type: "opponent_disconnected";
      gameId: string;
      abandonmentDeadline: number;
    }
  | { type: "opponent_reconnected"; gameId: string }
  | {
      type: "game_over";
      gameId: string;
      result: string;
      termination: string;
      ratingChanges: RatingChanges | null;
    }
  | {
      type: "challenge_created";
      challengeId: string;
      timeControl: string;
      rated: boolean;
    }
  | {
      type: "challenge_cancelled";
      challengeId: string;
      reason: ChallengeCancelReason;
    }
  | { type: "error"; code: string; message: string }
  | { type: "pong"; serverTime: number };

/** Why your open Challenge closed without a game. */
export type ChallengeCancelReason =
  | "cancelled"
  | "expired"
  | "creator_left"
  | "replaced"
  | "game_started";

/**
 * The same contract as data, so a test can compare it with the backend: message type -> its
 * fields (without `type`). Keep in step with the unions above.
 */
export const CLIENT_MESSAGE_FIELDS = {
  auth: ["token"],
  seek: ["timeControl", "rated"],
  cancel_seek: [],
  join_game: ["gameId"],
  move: ["gameId", "uci"],
  resign: ["gameId"],
  ping: [],
  create_challenge: ["timeControl", "rated"],
  cancel_challenge: [],
  accept_challenge: ["challengeId"],
} as const satisfies Record<ClientMessage["type"], readonly string[]>;

export const SERVER_MESSAGE_FIELDS = {
  auth_ok: ["participant", "activeGameId"],
  seek_queued: ["timeControl", "rated"],
  seek_cancelled: [],
  game_state: [
    "gameId",
    "fen",
    "moves",
    "clock",
    "serverTime",
    "status",
    "sideToMove",
    "players",
    "timeControl",
    "rated",
    "result",
    "termination",
    "color",
  ],
  game_start: ["gameId", "color", "game"],
  move: ["gameId", "ply", "uci", "san", "fen", "clock", "serverTime"],
  move_rejected: ["gameId", "reason"],
  opponent_disconnected: ["gameId", "abandonmentDeadline"],
  opponent_reconnected: ["gameId"],
  game_over: ["gameId", "result", "termination", "ratingChanges"],
  challenge_created: ["challengeId", "timeControl", "rated"],
  challenge_cancelled: ["challengeId", "reason"],
  error: ["code", "message"],
  pong: ["serverTime"],
} as const satisfies Record<ServerMessage["type"], readonly string[]>;
