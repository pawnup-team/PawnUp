import { CLASSIFICATION_COLORS } from "@/constants";
import { Color, MoveClassification } from "@/types/enums";
import { CurrentPosition } from "@/types/eval";
import { useTheme } from "@mui/material";
import { Chess, Move } from "chess.js";
import { PrimitiveAtom, atom, useAtomValue, useSetAtom } from "jotai";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Chessboard } from "react-chessboard";
import {
  Arrow,
  CustomSquareRenderer,
  PromotionPieceOption,
  Square,
} from "react-chessboard/dist/chessboard/types";
import tinycolor from "tinycolor2";
import { legalTargets } from "@/lib/legalTargets";
import { getCustomPieces } from "./pieces";
import { getSquareRenderer } from "./squareRenderer";
import { boardHueAtom, pieceSetAtom, useBoardScheme } from "./states";

export interface ControlledBoardProps {
  id: string;
  /** The position to draw. The board never changes it: the owner does, after onMove. */
  fen: string;
  orientation: Color;
  /** Who may move: one colour, `true` for both sides, `false` for nobody. */
  canMove: Color | boolean;
  /**
   * The player asked for this move (UCI, with the piece when promoting: "e7e8q").
   * Return true if it was accepted; the board then leaves the piece where it was dropped.
   */
  onMove: (uci: string) => boolean;
  boardSize?: number;
  /** Highlighted as the last move, unless `currentPositionAtom` carries it. */
  lastMove?: Pick<Move, "from" | "to">;
  currentPositionAtom?: PrimitiveAtom<CurrentPosition>;
  showBestMoveArrow?: boolean;
  showPlayerMoveIconAtom?: PrimitiveAtom<boolean>;
}

const toUci = (from: string, to: string, promotion?: string) =>
  `${from}${to}${promotion ?? ""}`;

/**
 * A board whose position belongs to its owner. It draws `fen`, lets the right side pick up
 * pieces, turns clicks and drops into a UCI move and hands it to `onMove`. It reads the position
 * with chess.js only to offer legal destinations and to spot promotions; it never plays a move.
 */
export default function ControlledBoard({
  id: boardId,
  fen,
  orientation,
  canMove,
  onMove,
  boardSize,
  lastMove,
  currentPositionAtom: externalPositionAtom,
  showBestMoveArrow = false,
  showPlayerMoveIconAtom,
}: ControlledBoardProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);

  // the highlight of the last move comes from the owner's atom if it has one, else from props
  const ownPositionAtom = useMemo(() => atom<CurrentPosition>({}), []);
  const currentPositionAtom = externalPositionAtom ?? ownPositionAtom;
  const setOwnPosition = useSetAtom(ownPositionAtom);
  useEffect(() => {
    // the square renderer reads only from/to, so a partial Move is enough
    if (!externalPositionAtom) setOwnPosition({ lastMove: lastMove as Move });
  }, [externalPositionAtom, lastMove, setOwnPosition]);

  const clickedSquaresAtom = useMemo(() => atom<Square[]>([]), []);
  const setClickedSquares = useSetAtom(clickedSquaresAtom);
  const playableSquaresAtom = useMemo(() => atom<Square[]>([]), []);
  const setPlayableSquares = useSetAtom(playableSquaresAtom);
  const captureSquaresAtom = useMemo(() => atom<Square[]>([]), []);
  const setCaptureSquares = useSetAtom(captureSquaresAtom);
  const selectedSquareAtom = useMemo(() => atom<Square | null>(null), []);
  const setSelectedSquare = useSetAtom(selectedSquareAtom);
  const position = useAtomValue(currentPositionAtom);
  const [showPromotionDialog, setShowPromotionDialog] = useState(false);
  const [moveClickFrom, setMoveClickFrom] = useState<Square | null>(null);
  const [moveClickTo, setMoveClickTo] = useState<Square | null>(null);
  const pieceSet = useAtomValue(pieceSetAtom);
  const boardHue = useAtomValue(boardHueAtom);
  const theme = useTheme();
  const scheme = useBoardScheme();

  useEffect(() => {
    setClickedSquares([]);
  }, [fen, setClickedSquares]);

  const isPiecePlayable = useCallback(
    ({ piece }: { piece: string }): boolean => {
      if (chess.isGameOver() || !canMove) return false;
      return canMove === true || canMove === piece[0];
    },
    [canMove, chess]
  );

  const isPromotion = useCallback(
    (from: Square, to: Square) =>
      chess
        .moves({ square: from, verbose: true })
        .some((m) => m.to === to && m.promotion),
    [chess]
  );

  const onPieceDrop = useCallback(
    (source: Square, target: Square, piece: string): boolean => {
      if (!isPiecePlayable({ piece })) return false;
      // a promotion needs the piece first: the board's own dialog asks, then onPromotionPieceSelect
      if (isPromotion(source, target)) return false;
      return onMove(toUci(source, target));
    },
    [isPiecePlayable, isPromotion, onMove]
  );

  const resetMoveClick = useCallback(
    (square?: Square | null) => {
      setMoveClickFrom(square ?? null);
      setSelectedSquare(square ?? null);
      setMoveClickTo(null);
      setShowPromotionDialog(false);
      // quiet moves get a dot, captures a ring; none for a piece you may not move
      const { quiet, captures } = square
        ? legalTargets(fen, square, canMove)
        : { quiet: [], captures: [] };
      setPlayableSquares(quiet);
      setCaptureSquares(captures);
    },
    [setSelectedSquare, setPlayableSquares, setCaptureSquares, fen, canMove]
  );

  const handleSquareLeftClick = useCallback(
    (square: Square, piece?: string) => {
      setClickedSquares([]);

      if (!moveClickFrom) {
        if (piece && !isPiecePlayable({ piece })) return;
        resetMoveClick(square);
        return;
      }

      const validMoves = chess.moves({ square: moveClickFrom, verbose: true });
      const move = validMoves.find((m) => m.to === square);

      if (!move) {
        resetMoveClick(square);
        return;
      }

      setMoveClickTo(square);

      if (
        move.piece === "p" &&
        ((move.color === "w" && square[1] === "8") ||
          (move.color === "b" && square[1] === "1"))
      ) {
        setShowPromotionDialog(true);
        return;
      }

      const accepted = onMove(toUci(moveClickFrom, square));
      resetMoveClick(accepted ? undefined : square);
    },
    [
      chess,
      isPiecePlayable,
      moveClickFrom,
      onMove,
      resetMoveClick,
      setClickedSquares,
    ]
  );

  const handleSquareRightClick = useCallback(
    (square: Square) => {
      setClickedSquares((prev) =>
        prev.includes(square)
          ? prev.filter((s) => s !== square)
          : [...prev, square]
      );
    },
    [setClickedSquares]
  );

  const handlePieceDragBegin = useCallback(
    (_: string, square: Square) => resetMoveClick(square),
    [resetMoveClick]
  );

  const handlePieceDragEnd = useCallback(
    () => resetMoveClick(),
    [resetMoveClick]
  );

  const onPromotionPieceSelect = useCallback(
    (piece?: PromotionPieceOption, from?: Square, to?: Square) => {
      if (!piece) return false;
      const promotion = piece[1]?.toLowerCase() ?? "q";
      const source = moveClickFrom && moveClickTo ? moveClickFrom : from;
      const target = moveClickFrom && moveClickTo ? moveClickTo : to;

      if (source && target) {
        const accepted = onMove(toUci(source, target, promotion));
        resetMoveClick();
        return accepted;
      }

      resetMoveClick(moveClickFrom);
      return false;
    },
    [moveClickFrom, moveClickTo, onMove, resetMoveClick]
  );

  const customArrows: Arrow[] = useMemo(() => {
    const bestMove = position?.lastEval?.bestMove;
    const moveClassification = position?.eval?.moveClassification;

    if (
      bestMove &&
      showBestMoveArrow &&
      moveClassification !== MoveClassification.Best &&
      moveClassification !== MoveClassification.Opening &&
      moveClassification !== MoveClassification.Forced &&
      moveClassification !== MoveClassification.Perfect
    ) {
      return [
        [
          bestMove.slice(0, 2),
          bestMove.slice(2, 4),
          tinycolor(CLASSIFICATION_COLORS[MoveClassification.Best])
            .spin(-boardHue)
            .toHexString(),
        ] as Arrow,
      ];
    }

    return [];
  }, [position, showBestMoveArrow, boardHue]);

  const SquareRenderer: CustomSquareRenderer = useMemo(
    () =>
      getSquareRenderer({
        currentPositionAtom,
        clickedSquaresAtom,
        playableSquaresAtom,
        captureSquaresAtom,
        selectedSquareAtom,
        boardOrientation: orientation,
        showPlayerMoveIconAtom,
        boardSize: boardSize || 400,
      }),
    [
      currentPositionAtom,
      clickedSquaresAtom,
      playableSquaresAtom,
      captureSquaresAtom,
      selectedSquareAtom,
      orientation,
      showPlayerMoveIconAtom,
      boardSize,
    ]
  );

  const customPieces = useMemo(() => getCustomPieces(pieceSet), [pieceSet]);

  const customBoardStyle = useMemo(() => {
    const commonBoardStyle = {
      borderRadius: "6px",
      boxShadow: theme.shadows[2],
    };
    return boardHue
      ? { ...commonBoardStyle, filter: `hue-rotate(${boardHue}deg)` }
      : commonBoardStyle;
  }, [boardHue, theme.shadows]);

  return (
    <Chessboard
      id={`${boardId}-${canMove}`}
      position={fen}
      onPieceDrop={onPieceDrop}
      boardOrientation={orientation === Color.White ? "white" : "black"}
      customBoardStyle={customBoardStyle}
      customLightSquareStyle={{ backgroundColor: scheme.light }}
      customDarkSquareStyle={{ backgroundColor: scheme.dark }}
      showBoardNotation={false}
      customArrows={customArrows}
      isDraggablePiece={isPiecePlayable}
      customSquare={SquareRenderer}
      onSquareClick={handleSquareLeftClick}
      onSquareRightClick={handleSquareRightClick}
      onPieceDragBegin={handlePieceDragBegin}
      onPieceDragEnd={handlePieceDragEnd}
      onPromotionPieceSelect={onPromotionPieceSelect}
      showPromotionDialog={showPromotionDialog}
      promotionToSquare={moveClickTo}
      animationDuration={200}
      customPieces={customPieces}
    />
  );
}
