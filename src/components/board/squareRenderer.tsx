import { CurrentPosition } from "@/types/eval";
import { Color, MoveClassification } from "@/types/enums";
import { PrimitiveAtom, atom, useAtomValue } from "jotai";
import Image from "next/image";
import { CSSProperties, forwardRef, memo, useMemo } from "react";
import {
  CustomSquareProps,
  Square,
} from "react-chessboard/dist/chessboard/types";
import { CLASSIFICATION_COLORS } from "@/constants";
import { boardHueAtom, useBoardScheme } from "./states";
import { SquareNotation } from "./notation";
import tinycolor from "tinycolor2";
import { areObjectsEqual, isObject } from "@/lib/object";
import { useMediaQuery } from "@mui/material";

export interface Props {
  currentPositionAtom: PrimitiveAtom<CurrentPosition>;
  clickedSquaresAtom: PrimitiveAtom<Square[]>;
  playableSquaresAtom: PrimitiveAtom<Square[]>;
  captureSquaresAtom: PrimitiveAtom<Square[]>;
  selectedSquareAtom: PrimitiveAtom<Square | null>;
  boardOrientation: Color;
  showPlayerMoveIconAtom?: PrimitiveAtom<boolean>;
  boardSize: number;
}

export function getSquareRenderer({
  currentPositionAtom,
  clickedSquaresAtom,
  playableSquaresAtom,
  captureSquaresAtom,
  selectedSquareAtom,
  boardOrientation,
  showPlayerMoveIconAtom = atom(false),
  boardSize,
}: Props) {
  const squareRenderer = memo(
    forwardRef<HTMLDivElement, CustomSquareProps>((props, ref) => {
      const { children, square, style, squareColor } = props;
      const boardHue = useAtomValue(boardHueAtom);
      const scheme = useBoardScheme();
      const tone = squareColor === "white" ? "light" : "dark";

      const isClicked = useAtomValue(
        useMemo(
          () => atom((get) => get(clickedSquaresAtom).includes(square)),
          [square]
        )
      );

      const isPlayable = useAtomValue(
        useMemo(
          () => atom((get) => get(playableSquaresAtom).includes(square)),
          [square]
        )
      );

      const isCapture = useAtomValue(
        useMemo(
          () => atom((get) => get(captureSquaresAtom).includes(square)),
          [square]
        )
      );

      const isSelected = useAtomValue(
        useMemo(
          () => atom((get) => get(selectedSquareAtom) === square),
          [square]
        )
      );

      const isFromSquare = useAtomValue(
        useMemo(
          () =>
            atom((get) => get(currentPositionAtom).lastMove?.from === square),
          [square]
        )
      );

      const isToSquare = useAtomValue(
        useMemo(
          () => atom((get) => get(currentPositionAtom).lastMove?.to === square),
          [square]
        )
      );

      const showPlayerMoveIcon = useAtomValue(
        useMemo(
          () =>
            atom((get) => {
              const showIcon = get(showPlayerMoveIconAtom);
              return isToSquare ? showIcon : false;
            }),
          [isToSquare]
        )
      );

      const moveClassification = useAtomValue(
        useMemo(
          () =>
            atom((get) => {
              const evalData = get(currentPositionAtom).eval;

              const isNeeded = isFromSquare || isToSquare;
              if (!isNeeded) return undefined;

              return evalData?.moveClassification;
            }),
          [isFromSquare, isToSquare]
        )
      );

      // The scheme's own highlights are real square colours (selected piece, last move).
      // A right-click mark and an analysis move classification stay translucent overlays.
      const isLastMove = isFromSquare || isToSquare;
      const solidHighlight: string | undefined = isClicked
        ? undefined
        : isSelected
          ? scheme.selected[tone]
          : isLastMove && !moveClassification
            ? scheme.lastMove[tone]
            : undefined;

      const highlightSquareStyle: CSSProperties | undefined = useMemo(
        () =>
          isClicked
            ? rightClickSquareStyle
            : isLastMove && !isSelected && moveClassification
              ? previousMoveSquareStyle(moveClassification)
              : undefined,
        [isClicked, isLastMove, isSelected, moveClassification]
      );

      // what is actually painted under the label, so it can pick a readable ink
      const background =
        solidHighlight ??
        (highlightSquareStyle
          ? tinycolor
              .mix(
                scheme[tone],
                highlightSquareStyle.backgroundColor ?? scheme[tone],
                Number(highlightSquareStyle.opacity ?? 0) * 100
              )
              .toHexString()
          : scheme[tone]);

      const isLgOrGreater = useMediaQuery((theme) =>
        theme.breakpoints.up("lg")
      );

      const isBorderColumn = square[0] === "a" || square[0] === "h";
      const iconOffset = isBorderColumn && !isLgOrGreater ? 8 : 0;

      return (
        <div
          ref={ref}
          style={{
            ...style,
            backgroundColor:
              solidHighlight ?? (style?.backgroundColor as string),
            position: "relative",
            filter: boardHue ? `hue-rotate(-${boardHue}deg)` : undefined,
          }}
        >
          {children}
          {highlightSquareStyle && <div style={highlightSquareStyle} />}
          {isPlayable && <div style={playableSquareStyles} />}
          {isCapture && (
            <div style={captureSquareStyle(scheme.capture[tone])} />
          )}
          <SquareNotation
            square={square}
            background={background}
            orientation={boardOrientation}
            boardSize={boardSize}
            scheme={scheme}
          />
          {moveClassification && showPlayerMoveIcon && isToSquare && (
            <Image
              src={`/icons/${moveClassification}.png`}
              alt="move-icon"
              width={Math.min(40, boardSize * 0.06)}
              height={Math.min(40, boardSize * 0.06)}
              style={{
                position: "absolute",
                top: Math.max(-13.5, boardSize * -0.03) + iconOffset + "px",
                right: Math.max(-13.5, boardSize * -0.03) + iconOffset + "px",
                zIndex: 100,
              }}
            />
          )}
        </div>
      );
    }),
    (prevProps, nextProps) => {
      if (prevProps === nextProps) return true;
      if (prevProps.square !== nextProps.square) return false;
      if (prevProps.squareColor !== nextProps.squareColor) return false;
      if (prevProps.key !== nextProps.key) return false;
      if (prevProps.ref !== nextProps.ref) return false;
      if (!areObjectsEqual(prevProps.style, nextProps.style)) return false;
      if (!areChildrensEqual(prevProps.children, nextProps.children)) {
        return false;
      }
      return true;
    }
  );

  squareRenderer.displayName = "SquareRenderer";

  return squareRenderer;
}

const rightClickSquareStyle: CSSProperties = {
  position: "absolute",
  width: "100%",
  height: "100%",
  backgroundColor: "#eb6150",
  opacity: "0.8",
};

const playableSquareStyles: CSSProperties = {
  position: "absolute",
  width: "100%",
  height: "100%",
  backgroundColor: "rgba(0,0,0,.14)",
  padding: "35%",
  backgroundClip: "content-box",
  borderRadius: "50%",
  boxSizing: "border-box",
};

/** A ring around the piece, inside the square, in the scheme's capture colour. */
const captureSquareStyle = (color: string): CSSProperties => ({
  position: "absolute",
  width: "100%",
  height: "100%",
  background: `radial-gradient(circle closest-side, transparent 78%, ${color} 80%, ${color} 94%, transparent 96%)`,
  pointerEvents: "none",
});

const previousMoveSquareStyle = (
  moveClassification: MoveClassification
): CSSProperties => ({
  position: "absolute",
  width: "100%",
  height: "100%",
  backgroundColor: CLASSIFICATION_COLORS[moveClassification],
  opacity: 0.5,
});

const areChildrensEqual = (
  prevChildren: React.ReactNode,
  nextChildren: React.ReactNode
): boolean => {
  if (prevChildren === nextChildren) return true;
  if (!Array.isArray(prevChildren) || !Array.isArray(nextChildren)) {
    return false;
  }
  if (prevChildren.length !== nextChildren.length) return false;

  for (let i = 0; i < prevChildren.length; i++) {
    const prevChild: unknown = prevChildren[i];
    const nextChild: unknown = nextChildren[i];

    if (prevChild === nextChild) continue;

    if (!isElementWithProps(prevChild) || !isElementWithProps(nextChild)) {
      return false;
    }

    for (const key of ["row", "col", "piece", "square"]) {
      if (prevChild.props[key] !== nextChild.props[key]) {
        return false;
      }
    }
  }

  return true;
};

const isElementWithProps = (
  node: unknown
): node is React.ReactElement<Record<string, unknown>> => {
  return isObject(node) && "props" in node && isObject(node.props);
};
