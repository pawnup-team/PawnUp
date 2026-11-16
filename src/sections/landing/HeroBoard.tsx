import { boardColors } from "@/theme";
import { getCustomPieces } from "@/components/board/pieces";
import { pieceSetAtom } from "@/components/board/states";
import { Box, Typography } from "@mui/material";
import { Chess } from "chess.js";
import { useAtomValue } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { Chessboard } from "react-chessboard";

// Morphy's "Opera Game" (Paris, 1858), a public-domain game that ends in a mating net.
const OPERA_GAME = [
  "e4", "e5", "Nf3", "d6", "d4", "Bg4", "dxe5", "Bxf3", "Qxf3", "dxe5",
  "Bc4", "Nf6", "Qb3", "Qe7", "Nc3", "c6", "Bg5", "b5", "Nxb5", "cxb5",
  "Bxb5+", "Nbd7", "O-O-O", "Rd8", "Rxd7", "Rxd7", "Rd1", "Qe6", "Bxd7+",
  "Nxd7", "Qb8+", "Nxb8", "Rd8#",
]; // prettier-ignore

const POSITIONS = (() => {
  const chess = new Chess();
  return [
    chess.fen(),
    ...OPERA_GAME.map((san) => {
      chess.move(san);
      return chess.fen();
    }),
  ];
})();

const LAST = POSITIONS.length - 1;
// The loop starts here (after 10...cxb5), so the first paint is already an interesting position.
const LOOP_START = 20;
const MOVE_MS = 1100;
const HOLD_MS = 5000;

/**
 * The hero: a real board replaying the end of the Opera Game on a loop. The one moving thing
 * on the page. With reduced motion it simply shows the final, checkmating position.
 */
export default function HeroBoard() {
  const pieceSet = useAtomValue(pieceSetAtom);
  const pieces = useMemo(() => getCustomPieces(pieceSet), [pieceSet]);
  const [ply, setPly] = useState(LOOP_START);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      setPly(LAST);
    }
  }, []);

  useEffect(() => {
    if (still) return;
    const timer = setTimeout(
      () => setPly((p) => (p >= LAST ? LOOP_START : p + 1)),
      ply === LAST ? HOLD_MS : MOVE_MS
    );
    return () => clearTimeout(timer);
  }, [ply, still]);

  return (
    <Box sx={{ width: "100%", maxWidth: 560, mx: "auto" }}>
      <Box
        role="img"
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
          position={POSITIONS[ply]}
          arePiecesDraggable={false}
          animationDuration={still ? 0 : 280}
          customPieces={pieces}
          customLightSquareStyle={{ backgroundColor: boardColors.light }}
          customDarkSquareStyle={{ backgroundColor: boardColors.dark }}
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
