import { Box } from "@mui/material";
import { CustomPieces, Piece } from "react-chessboard/dist/chessboard/types";

export const PIECE_CODES = [
  "wP",
  "wB",
  "wN",
  "wR",
  "wQ",
  "wK",
  "bP",
  "bB",
  "bN",
  "bR",
  "bQ",
  "bK",
] as const satisfies Piece[];

/** The board's pieces drawn from one of the piece sets in public/piece/<set>/. */
export const getCustomPieces = (pieceSet: string): CustomPieces =>
  PIECE_CODES.reduce<CustomPieces>((acc, piece) => {
    acc[piece] = ({ squareWidth }) => (
      <Box
        width={squareWidth}
        height={squareWidth}
        sx={{
          backgroundImage: `url(/piece/${pieceSet}/${piece}.svg)`,
          backgroundSize: "contain",
        }}
      />
    );

    return acc;
  }, {});
