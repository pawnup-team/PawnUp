import { Color } from "@/types/enums";
import { Chess } from "chess.js";

export enum Result {
  WhiteWins = "1-0",
  BlackWins = "0-1",
  Draw = "1/2-1/2",
}

export enum Termination {
  Checkmate = "checkmate",
  Resignation = "resignation",
  Timeout = "timeout",
  Stalemate = "stalemate",
  InsufficientMaterial = "insufficient_material",
  FiftyMoveRule = "fifty_move_rule",
  ThreefoldRepetition = "threefold_repetition",
  Agreement = "agreement",
  Abandonment = "abandonment",
}

export interface GameEnd {
  result: Result;
  termination: Termination;
}

const winFor = (color: Color): Result =>
  color === Color.White ? Result.WhiteWins : Result.BlackWins;

const opponentOf = (color: Color): Color =>
  color === Color.White ? Color.Black : Color.White;

type Piece = { color: string; type: string; square: string };

const isDarkSquare = (square: string): boolean =>
  (square.charCodeAt(0) - 96 + Number(square[1])) % 2 === 0;

/**
 * Can `color` still checkmate (with the opponent's help)? Mirrors python-chess's
 * has_insufficient_material, so frontend and backend share one definition; both are
 * tested against shared/fixtures/insufficient_material.json.
 */
export const canStillMate = (game: Chess, color: Color): boolean => {
  const all: Piece[] = game
    .board()
    .flat()
    .filter((p): p is NonNullable<typeof p> => p !== null);
  const own = all.filter((p) => p.color === color);
  const has = (list: Piece[], ...types: string[]) =>
    list.some((p) => types.includes(p.type));

  if (has(own, "p", "r", "q")) return true;
  if (has(own, "n")) {
    const opponentHasOthers = all.some(
      (p) => p.color !== color && p.type !== "k" && p.type !== "q"
    );
    return own.length > 2 || opponentHasOthers;
  }
  if (has(own, "b")) {
    const bishops = all.filter((p) => p.type === "b");
    const sameColoured =
      bishops.every((b) => isDarkSquare(b.square)) ||
      bishops.every((b) => !isDarkSquare(b.square));
    return !(sameColoured && !has(all, "p") && !has(all, "n"));
  }
  return false;
};

/**
 * Rule R4: a finished game has exactly one Result and one Termination, and they
 * agree. Returns undefined while the game is still in progress.
 */
export const deriveTermination = (
  game: Chess,
  params: { resigned?: Color; timedOut?: Color } = {}
): GameEnd | undefined => {
  if (params.resigned) {
    return {
      result: winFor(opponentOf(params.resigned)),
      termination: Termination.Resignation,
    };
  }

  if (params.timedOut) {
    // FIDE: a flagged player draws if the opponent cannot possibly checkmate
    const opponent = opponentOf(params.timedOut);
    return canStillMate(game, opponent)
      ? { result: winFor(opponent), termination: Termination.Timeout }
      : { result: Result.Draw, termination: Termination.InsufficientMaterial };
  }

  if (game.isCheckmate()) {
    // the side to move is the one that has been mated
    return {
      result: winFor(opponentOf(game.turn() as Color)),
      termination: Termination.Checkmate,
    };
  }
  if (game.isStalemate()) {
    return { result: Result.Draw, termination: Termination.Stalemate };
  }
  if (game.isInsufficientMaterial()) {
    return {
      result: Result.Draw,
      termination: Termination.InsufficientMaterial,
    };
  }
  if (game.isThreefoldRepetition()) {
    return {
      result: Result.Draw,
      termination: Termination.ThreefoldRepetition,
    };
  }
  if (game.isDrawByFiftyMoves()) {
    return { result: Result.Draw, termination: Termination.FiftyMoveRule };
  }

  return undefined;
};

/**
 * Human wording of a game end, e.g. "Ana won by checkmate" or "Draw by stalemate". The winner is
 * named by name unless both players share a name (two Guests): then by color.
 */
export const describeTermination = (
  { result, termination }: GameEnd,
  names: { white: string; black: string }
): string => {
  const same = names.white === names.black;
  const white = same ? "White" : names.white;
  const black = same ? "Black" : names.black;
  const winner = result === Result.WhiteWins ? white : black;

  switch (termination) {
    case Termination.Checkmate:
      return `${winner} won by checkmate`;
    case Termination.Resignation:
      return `${winner} won by resignation`;
    case Termination.Timeout:
      return `${winner} won on time`;
    case Termination.Abandonment:
      return `${winner} won by abandonment`;
    case Termination.Stalemate:
      return "Draw by stalemate";
    case Termination.InsufficientMaterial:
      return "Draw by insufficient material";
    case Termination.ThreefoldRepetition:
      return "Draw by threefold repetition";
    case Termination.FiftyMoveRule:
      return "Draw by fifty-move rule";
    case Termination.Agreement:
      return "Draw by agreement";
  }
};
