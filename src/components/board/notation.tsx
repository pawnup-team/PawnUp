import type { BoardScheme } from "@/theme/tokens";
import { Color } from "@/types/enums";
import { bestInk } from "./ink";

interface Props {
  square: string;
  /** the colour actually painted on the square, highlight included */
  background: string;
  orientation: Color;
  boardSize: number;
  scheme: BoardScheme;
}

/**
 * The rank number and file letter of a square. Drawn by us instead of react-chessboard because
 * the library uses one colour for both square tones, which cannot reach AA contrast on both.
 * Numbers sit on the left-hand column, letters on the bottom row (as seen by the player).
 */
export function SquareNotation({
  square,
  background,
  orientation,
  boardSize,
  scheme,
}: Props) {
  const file = square[0];
  const rank = square[1];
  const white = orientation === Color.White;
  const showRank = white ? file === "a" : file === "h";
  const showFile = white ? rank === "1" : rank === "8";
  if (!showRank && !showFile) return null;

  const common = {
    position: "absolute",
    zIndex: 3,
    userSelect: "none",
    pointerEvents: "none",
    fontWeight: 700,
    lineHeight: 1,
    fontSize: Math.max(11, boardSize / 46),
    color: bestInk(background, scheme),
  } as const;

  return (
    <>
      {showRank && <span style={{ ...common, top: 3, left: 4 }}>{rank}</span>}
      {showFile && (
        <span style={{ ...common, bottom: 3, right: 4 }}>{file}</span>
      )}
    </>
  );
}
