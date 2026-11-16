import { SquareNotation } from "@/components/board/notation";
import { Color } from "@/types/enums";
import { getCustomPieces } from "@/components/board/pieces";
import { pieceSetAtom, useBoardScheme } from "@/components/board/states";
import { Box, Typography } from "@mui/material";
import { Chess, Square } from "chess.js";
import { useAtomValue } from "jotai";
import { forwardRef, useEffect, useMemo, useState } from "react";
import { Chessboard } from "react-chessboard";
import { CustomSquareProps } from "react-chessboard/dist/chessboard/types";

// Morphy's "Opera Game" (Paris, 1858), a public-domain game that ends in a mating net.
const OPERA_GAME = [
  "e4", "e5", "Nf3", "d6", "d4", "Bg4", "dxe5", "Bxf3", "Qxf3", "dxe5",
  "Bc4", "Nf6", "Qb3", "Qe7", "Nc3", "c6", "Bg5", "b5", "Nxb5", "cxb5",
  "Bxb5+", "Nbd7", "O-O-O", "Rd8", "Rxd7", "Rxd7", "Rd1", "Qe6", "Bxd7+",
  "Nxd7", "Qb8+", "Nxb8", "Rd8#",
]; // prettier-ignore

interface Frame {
  fen: string;
  lastMove?: { from: Square; to: Square };
}

const FRAMES: Frame[] = (() => {
  const chess = new Chess();
  return [
    { fen: chess.fen() },
    ...OPERA_GAME.map((san) => {
      const { from, to } = chess.move(san);
      return { fen: chess.fen(), lastMove: { from, to } };
    }),
  ];
})();

const LAST = FRAMES.length - 1;
// The loop starts here (after 10...cxb5), so the first paint is already an interesting position.
const LOOP_START = 20;
const MOVE_MS = 1100;
const SLIDE_MS = 280; // react-chessboard animationDuration
const SETTLE_MS = SLIDE_MS + 120;
const HOLD_MS = 5000;

// The label's ink depends on the square colour, so squares need their own renderer.
const HERO_BOARD_SIZE = 480;
const HeroSquare = forwardRef<HTMLDivElement, CustomSquareProps>(
  ({ children, square, style }, ref) => {
    const scheme = useBoardScheme();
    return (
      <div ref={ref} style={{ ...style, position: "relative" }}>
        {children}
        <SquareNotation
          square={square}
          background={(style?.backgroundColor as string) ?? scheme.light}
          orientation={Color.White}
          boardSize={HERO_BOARD_SIZE}
          scheme={scheme}
        />
      </div>
    );
  }
);
HeroSquare.displayName = "HeroSquare";

/**
 * The hero: a real board replaying the end of the Opera Game on a loop. The one moving thing
 * on the page. With reduced motion it simply shows the final, checkmating position.
 */
export default function HeroBoard() {
  const pieceSet = useAtomValue(pieceSetAtom);
  const pieces = useMemo(() => getCustomPieces(pieceSet), [pieceSet]);
  const scheme = useBoardScheme();
  const [ply, setPly] = useState(LOOP_START);
  const [still, setStill] = useState(false);
  const [settled, setSettled] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      setPly(LAST);
    }
  }, []);

  // `settled` is false while a piece is sliding, so screenshots and tests can wait for it.
  useEffect(() => {
    setSettled(false);
    const timer = setTimeout(() => setSettled(true), still ? 0 : SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ply, still]);

  useEffect(() => {
    if (still) return;
    const timer = setTimeout(
      () => setPly((p) => (p >= LAST ? LOOP_START : p + 1)),
      ply === LAST ? HOLD_MS : MOVE_MS
    );
    return () => clearTimeout(timer);
  }, [ply, still]);

  const { fen, lastMove } = FRAMES[ply];
  const lastMoveStyles = Object.fromEntries(
    [lastMove?.from, lastMove?.to].flatMap((square) =>
      square
        ? [
            [
              square,
              {
                backgroundColor:
                  scheme.lastMove[
                    (square.charCodeAt(0) + Number(square[1])) % 2 === 0
                      ? "dark"
                      : "light"
                  ],
              },
            ],
          ]
        : []
    )
  );

  return (
    <Box sx={{ width: "100%", maxWidth: 560, mx: "auto" }}>
      <Box
        role="img"
        data-ply={ply}
        data-settled={settled}
        aria-label="A chessboard replaying Morphy's Opera Game, which ends in checkmate."
        sx={(theme) => ({
          borderRadius: "6px",
          overflow: "hidden",
          boxShadow: theme.shadows[2],
          border: 1,
          borderColor: "divider",
          pointerEvents: "none",
        })}
      >
        <Chessboard
          id="landing-hero"
          position={fen}
          arePiecesDraggable={false}
          animationDuration={still ? 0 : SLIDE_MS}
          customPieces={pieces}
          customLightSquareStyle={{ backgroundColor: scheme.light }}
          customDarkSquareStyle={{ backgroundColor: scheme.dark }}
          customSquareStyles={lastMoveStyles}
          customSquare={HeroSquare}
          showBoardNotation={false}
          customBoardStyle={{ borderRadius: 0 }}
        />
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: "block", mt: 1.5 }}
      >
        Morphy&apos;s Opera Game, Paris 1858
      </Typography>
    </Box>
  );
}
