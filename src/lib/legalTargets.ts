import { Chess, Square } from "chess.js";

/** Where a picked-up piece may go: quiet moves get a dot, captures get a ring. */
export interface LegalTargets {
  quiet: Square[];
  captures: Square[];
}

const NONE: LegalTargets = { quiet: [], captures: [] };

/**
 * The legal destinations of the piece on `square`, split by whether the move captures (en passant
 * included: the square the pawn moves to). Nothing for an empty square, for a piece `canMove` does
 * not allow (the opponent's, or nobody's), or once the Game is over. A promotion reaches its
 * square once, whatever the piece chosen.
 */
export function legalTargets(
  fen: string,
  square: Square,
  canMove: string | boolean
): LegalTargets {
  const chess = new Chess(fen);
  const piece = chess.get(square);
  if (!piece || chess.isGameOver()) return NONE;
  if (canMove !== true && canMove !== piece.color) return NONE;

  const quiet = new Set<Square>();
  const captures = new Set<Square>();
  for (const move of chess.moves({ square, verbose: true }))
    (move.isCapture() || move.isEnPassant() ? captures : quiet).add(move.to);
  return { quiet: [...quiet], captures: [...captures] };
}
