import { getCapturedPieces, getMaterialDifference } from "@/lib/chess";
import { Color } from "@/types/enums";
import { ReactElement, useMemo } from "react";

export interface Props {
  fen: string;
  color: Color;
}

const PIECE_SCALE = 0.55;

export default function CapturedPieces({ fen, color }: Props) {
  const piecesComponents = useMemo(() => {
    const capturedPieces = getCapturedPieces(fen, color);
    return capturedPieces.map(({ piece, count }) =>
      getCapturedPiecesComponents(piece, count)
    );
  }, [fen, color]);

  const materialDiff = useMemo(() => {
    const materialDiff = getMaterialDifference(fen);
    return color === Color.White ? materialDiff : -materialDiff;
  }, [fen, color]);

  return (
    <div
      className="flex items-end gap-1.5"
      style={{ marginLeft: `-${0.3 * PIECE_SCALE}rem` }}
    >
      <div className="flex gap-px">{piecesComponents}</div>

      {materialDiff > 0 && (
        <span
          className="ml-1"
          style={{
            lineHeight: `${PIECE_SCALE * 1.5}rem`,
            fontSize: `${PIECE_SCALE * 1.5}rem`,
          }}
        >
          +{materialDiff}
        </span>
      )}
    </div>
  );
}

const getCapturedPiecesComponents = (
  pieceSymbol: string,
  pieceCount: number | undefined
): ReactElement | null => {
  if (!pieceCount) return null;

  return (
    <div key={pieceSymbol} className="flex">
      {new Array(pieceCount).fill(0).map((_, index) => (
        <div
          key={`${pieceSymbol}-${index}`}
          className="bg-no-repeat"
          style={{
            width: `${2 * PIECE_SCALE}rem`,
            height: `${2 * PIECE_SCALE}rem`,
            marginLeft: index ? `-${1.2 * PIECE_SCALE}rem` : 0,
            backgroundImage: `url(/piece/cardinal/${pieceSymbol}.svg)`,
          }}
        />
      ))}
    </div>
  );
};
