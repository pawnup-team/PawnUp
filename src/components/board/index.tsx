import { useChessActions } from "@/hooks/useChessActions";
import { Color } from "@/types/enums";
import { CurrentPosition } from "@/types/eval";
import { Player } from "@/types/game";
import { Chess } from "chess.js";
import { PrimitiveAtom, atom, useAtomValue } from "jotai";
import { useCallback, useRef } from "react";
import ControlledBoard from "./controlledBoard";
import EvaluationBar from "./evaluationBar";
import PlayerHeader from "./playerHeader";

export interface Props {
  id: string;
  canPlay?: Color | boolean;
  gameAtom: PrimitiveAtom<Chess>;
  boardSize?: number;
  whitePlayer: Player;
  blackPlayer: Player;
  boardOrientation?: Color;
  currentPositionAtom?: PrimitiveAtom<CurrentPosition>;
  showBestMoveArrow?: boolean;
  showPlayerMoveIconAtom?: PrimitiveAtom<boolean>;
  showEvaluationBar?: boolean;
}

/**
 * The board of the analysis and engine-play pages: a chess.js game in a jotai atom, drawn by the
 * ControlledBoard, with the player headers and the evaluation bar around it. The game state
 * lives in `gameAtom`; this component only wires the board's moves back into it.
 */
export default function Board({
  id: boardId,
  canPlay,
  gameAtom,
  boardSize,
  whitePlayer,
  blackPlayer,
  boardOrientation = Color.White,
  currentPositionAtom = atom({}),
  showBestMoveArrow = false,
  showPlayerMoveIconAtom,
  showEvaluationBar = false,
}: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const game = useAtomValue(gameAtom);
  const { playMove } = useChessActions(gameAtom);

  const onMove = useCallback(
    (uci: string): boolean =>
      !!playMove({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      }),
    [playMove]
  );

  return (
    <div
      className="flex items-center justify-center"
      style={{ width: boardSize }}
    >
      {showEvaluationBar && (
        <EvaluationBar
          height={boardRef?.current?.offsetHeight || boardSize || 400}
          boardOrientation={boardOrientation}
          currentPositionAtom={currentPositionAtom}
        />
      )}

      <div
        className={`flex min-w-0 grow flex-col items-center justify-center gap-3 pl-1 ${
          showEvaluationBar ? "sm:pl-4" : "sm:pl-0"
        }`}
      >
        <PlayerHeader
          color={boardOrientation === Color.White ? Color.Black : Color.White}
          gameAtom={gameAtom}
          player={boardOrientation === Color.White ? blackPlayer : whitePlayer}
        />

        <div ref={boardRef} className="flex w-full items-center justify-center">
          <ControlledBoard
            id={boardId}
            fen={game.fen()}
            orientation={boardOrientation}
            canMove={canPlay ?? false}
            onMove={onMove}
            boardSize={boardSize}
            currentPositionAtom={currentPositionAtom}
            showBestMoveArrow={showBestMoveArrow}
            showPlayerMoveIconAtom={showPlayerMoveIconAtom}
          />
        </div>

        <PlayerHeader
          color={boardOrientation}
          gameAtom={gameAtom}
          player={boardOrientation === Color.White ? whitePlayer : blackPlayer}
        />
      </div>
    </div>
  );
}
