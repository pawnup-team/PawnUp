import type { GameState, ServerMessage } from "@/types/live";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  LiveGameAction,
  LiveGameState,
  canMove,
  displayFen,
  initialLiveGame,
  lastMoveOf,
  reduceLiveGame,
} from "./reducer";

const ID = "game-1";
const START = new Chess().fen();
const players = {
  white: { id: "a", isGuest: false, username: "ana" },
  black: { id: "b", isGuest: true, username: null },
};

const gameState = (over: Partial<GameState> = {}): GameState => ({
  type: "game_state",
  gameId: ID,
  fen: START,
  moves: [],
  clock: { white: 180_000, black: 180_000 },
  serverTime: 1_000,
  status: "live",
  sideToMove: "w",
  players,
  timeControl: "3+0",
  rated: false,
  result: null,
  termination: null,
  color: "w",
  ...over,
});

/** A server `move` message for the next SAN move of `chess` (which it plays). */
const serverMove = (chess: Chess, san: string, ply: number): ServerMessage => {
  const m = chess.move(san);
  return {
    type: "move",
    gameId: ID,
    ply,
    uci: m.from + m.to + (m.promotion ?? ""),
    san: m.san,
    fen: chess.fen(),
    clock: { white: 179_000, black: 180_000 },
    serverTime: 2_000 + ply,
  };
};

const run = (...actions: LiveGameAction[]): LiveGameState =>
  actions.reduce(reduceLiveGame, initialLiveGame);

const ready = (over: Partial<GameState> = {}) =>
  run({ type: "watch", gameId: ID }, gameState(over));

describe("loading a game", () => {
  it("watch starts loading, game_state fills everything in", () => {
    const loading = run({ type: "watch", gameId: ID });
    expect(loading.phase).toBe("loading");
    const state = reduceLiveGame(loading, gameState({ color: "b" }));
    expect(state).toMatchObject({
      phase: "ready",
      color: "b",
      timeControl: "3+0",
      status: "live",
      sideToMove: "w",
    });
    expect(state.clock).toEqual({ white: 180_000, black: 180_000 });
  });

  it("game_start for the watched game is the same as a game_state with a color", () => {
    const state = run(
      { type: "watch", gameId: ID },
      {
        type: "game_start",
        gameId: ID,
        color: "b",
        game: gameState({ color: "b" }),
      }
    );
    expect(state.phase).toBe("ready");
    expect(state.color).toBe("b");
  });

  it("ignores messages about another game", () => {
    const state = ready();
    expect(
      reduceLiveGame(state, { ...gameState(), gameId: "other", fen: "x" })
    ).toBe(state);
    expect(
      reduceLiveGame(state, {
        type: "game_over",
        gameId: "other",
        result: "1-0",
        termination: "resignation",
        ratingChanges: null,
      })
    ).toBe(state);
  });

  it("a load error ends loading with its code; the same error later is ignored", () => {
    const failed = run(
      { type: "watch", gameId: ID },
      { type: "error", code: "not_a_player", message: "no" }
    );
    expect(failed).toMatchObject({ phase: "error", errorCode: "not_a_player" });
    const live = ready();
    expect(
      reduceLiveGame(live, {
        type: "error",
        code: "not_a_player",
        message: "no",
      })
    ).toBe(live);
  });

  it("a game_state replaces everything, including a guess and an absence notice", () => {
    let state = ready();
    state = reduceLiveGame(state, {
      type: "opponent_disconnected",
      gameId: ID,
      abandonmentDeadline: 9,
    });
    state = reduceLiveGame(state, { type: "optimistic_move", uci: "e2e4" });
    state = reduceLiveGame(state, gameState({ serverTime: 5_000 }));
    expect(state.pending).toBeNull();
    expect(state.opponentAbsence).toBeNull();
    expect(state.serverTime).toBe(5_000);
  });
});

describe("moves from the server", () => {
  it("applies the next ply: position, move list, clock and side to move", () => {
    const chess = new Chess();
    const state = reduceLiveGame(ready(), serverMove(chess, "e4", 1));
    expect(state.moves).toEqual([{ ply: 1, uci: "e2e4", san: "e4" }]);
    expect(state.fen).toBe(chess.fen());
    expect(state.sideToMove).toBe("b");
    expect(state.clock.white).toBe(179_000);
    expect(state.serverTime).toBe(2_001);
  });

  it("ignores a ply it has already applied (duplicate)", () => {
    const chess = new Chess();
    const first = serverMove(chess, "e4", 1);
    const once = reduceLiveGame(ready(), first);
    expect(reduceLiveGame(once, first)).toBe(once);
  });

  it("ignores an older ply that arrives late", () => {
    const chess = new Chess();
    const m1 = serverMove(chess, "e4", 1);
    const m2 = serverMove(chess, "e5", 2);
    const state = run({ type: "watch", gameId: ID }, gameState(), m1, m2);
    expect(reduceLiveGame(state, m1)).toBe(state);
    expect(state.moves).toHaveLength(2);
  });

  it("a gap (ply 3 before ply 2) is not applied and asks for a re-sync", () => {
    const chess = new Chess();
    serverMove(chess, "e4", 1);
    serverMove(chess, "e5", 2);
    const m3 = serverMove(chess, "Nf3", 3);
    const state = reduceLiveGame(ready(), m3);
    expect(state.moves).toHaveLength(0);
    expect(state.needsSync).toBe(true);
    expect(canMove(state)).toBe(false);
    const resynced = reduceLiveGame(
      state,
      gameState({ fen: chess.fen(), sideToMove: "b" })
    );
    expect(resynced.needsSync).toBe(false);
  });

  it("does not apply a move once the game is over", () => {
    const state = reduceLiveGame(ready(), {
      type: "game_over",
      gameId: ID,
      result: "0-1",
      termination: "resignation",
      ratingChanges: null,
    });
    expect(reduceLiveGame(state, serverMove(new Chess(), "e4", 1))).toBe(state);
  });
});

describe("the player's own move (optimistic)", () => {
  it("shows the move at once, and the server echo confirms it without adding it twice", () => {
    const base = ready();
    const guessed = reduceLiveGame(base, {
      type: "optimistic_move",
      uci: "e2e4",
    });
    expect(guessed.pending?.uci).toBe("e2e4");
    expect(displayFen(guessed)).not.toBe(guessed.fen);
    expect(guessed.moves).toHaveLength(0); // the server's list is untouched
    expect(lastMoveOf(guessed)).toEqual({ from: "e2", to: "e4" });
    expect(canMove(guessed)).toBe(false); // one move at a time

    const confirmed = reduceLiveGame(guessed, serverMove(new Chess(), "e4", 1));
    expect(confirmed.pending).toBeNull();
    expect(confirmed.moves).toHaveLength(1);
    expect(displayFen(confirmed)).toBe(confirmed.fen);
  });

  it("move_rejected goes back to the last server position and says why", () => {
    const guessed = reduceLiveGame(ready(), {
      type: "optimistic_move",
      uci: "e2e4",
    });
    const back = reduceLiveGame(guessed, {
      type: "move_rejected",
      gameId: ID,
      reason: "not_your_turn",
    });
    expect(back.pending).toBeNull();
    expect(displayFen(back)).toBe(START);
    expect(back.notice).toBe("It isn't your turn.");
    expect(reduceLiveGame(back, { type: "dismiss_notice" }).notice).toBeNull();
  });

  it("drops the guess if a different move arrives first", () => {
    const guessed = reduceLiveGame(
      ready({
        color: "b",
        sideToMove: "b",
        fen: new Chess(
          "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
        ).fen(),
        moves: [{ ply: 1, uci: "e2e4", san: "e4" }],
      }),
      { type: "optimistic_move", uci: "e7e5" }
    );
    expect(guessed.pending).not.toBeNull();
    const other = new Chess(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    );
    const reply = serverMove(other, "c5", 2);
    const state = reduceLiveGame(guessed, reply);
    expect(state.pending).toBeNull();
    expect(state.fen).toBe(other.fen());
  });

  it("is refused when it is not your turn, the game is over, or the move is illegal", () => {
    const blackToMove = ready({ color: "b" }); // White moves first
    expect(
      reduceLiveGame(blackToMove, { type: "optimistic_move", uci: "e7e5" })
    ).toBe(blackToMove);
    const mine = ready();
    expect(reduceLiveGame(mine, { type: "optimistic_move", uci: "e2e5" })).toBe(
      mine
    );
    const over = ready({
      status: "finished",
      result: "1-0",
      termination: "resignation",
    });
    expect(reduceLiveGame(over, { type: "optimistic_move", uci: "e2e4" })).toBe(
      over
    );
    expect(canMove(over)).toBe(false);
  });

  it("a promotion keeps its piece in the pending move", () => {
    const fen = "8/P6k/8/8/8/8/8/K7 w - - 0 1";
    const state = reduceLiveGame(ready({ fen }), {
      type: "optimistic_move",
      uci: "a7a8q",
    });
    expect(state.pending?.uci).toBe("a7a8q");
    expect(state.pending?.fen.startsWith("Q7/")).toBe(true);
  });
});

describe("a dropped connection", () => {
  it("makes the position stale until the next game_state, so nobody can move", () => {
    const lost = reduceLiveGame(ready(), { type: "connection_lost" });
    expect(lost.needsSync).toBe(true);
    expect(canMove(lost)).toBe(false);
    const back = reduceLiveGame(lost, gameState({ serverTime: 9_000 }));
    expect(back.needsSync).toBe(false);
    expect(canMove(back)).toBe(true);
  });

  it("is ignored while no game is loaded", () => {
    expect(reduceLiveGame(initialLiveGame, { type: "connection_lost" })).toBe(
      initialLiveGame
    );
  });
});

describe("the opponent's connection and the end of the game", () => {
  it("shows the abandonment deadline, then clears it on reconnection", () => {
    let state = reduceLiveGame(ready(), {
      type: "opponent_disconnected",
      gameId: ID,
      abandonmentDeadline: 61_000,
    });
    expect(state.opponentAbsence).toEqual({ deadline: 61_000 });
    state = reduceLiveGame(state, { type: "opponent_reconnected", gameId: ID });
    expect(state.opponentAbsence).toBeNull();
  });

  it("game_over records the Result and Termination and stops play", () => {
    const state = reduceLiveGame(
      reduceLiveGame(ready(), {
        type: "opponent_disconnected",
        gameId: ID,
        abandonmentDeadline: 1,
      }),
      {
        type: "game_over",
        gameId: ID,
        result: "1-0",
        termination: "abandonment",
        ratingChanges: null,
      }
    );
    expect(state).toMatchObject({
      status: "finished",
      result: "1-0",
      termination: "abandonment",
      opponentAbsence: null,
    });
    expect(canMove(state)).toBe(false);
  });

  it("game_over keeps the rating changes of a rated game", () => {
    const ratingChanges = {
      white: { before: 1500, after: 1662, provisional: true },
      black: { before: 1500, after: 1338, provisional: true },
    };
    const state = reduceLiveGame(ready(), {
      type: "game_over",
      gameId: ID,
      result: "1-0",
      termination: "resignation",
      ratingChanges,
    });
    expect(state.ratingChanges).toEqual(ratingChanges);
    expect(ready().ratingChanges).toBeNull();
  });

  it("a second game_over cannot change the Result or Termination (R4)", () => {
    const first = reduceLiveGame(ready(), {
      type: "game_over",
      gameId: ID,
      result: "1-0",
      termination: "resignation",
      ratingChanges: null,
    });
    const again = reduceLiveGame(first, {
      type: "game_over",
      gameId: ID,
      result: "0-1",
      termination: "timeout",
      ratingChanges: null,
    });
    expect(again).toBe(first);
  });

  it("canMove is true only for the side to move in a live game", () => {
    expect(canMove(ready())).toBe(true);
    expect(canMove(ready({ color: "b" }))).toBe(false);
    expect(canMove(initialLiveGame)).toBe(false);
  });
});
