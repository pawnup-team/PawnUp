import { useChessActions } from "@/hooks/useChessActions";
import { Color } from "@/types/enums";
import { CurrentPosition } from "@/types/eval";
import { Player } from "@/types/game";
import { Grid2 as Grid } from "@mui/material";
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
    <Grid
      container
      justifyContent="center"
      alignItems="center"
      wrap="nowrap"
      width={boardSize}
    >
      {showEvaluationBar && (
        <EvaluationBar
          height={boardRef?.current?.offsetHeight || boardSize || 400}
          boardOrientation={boardOrientation}
          currentPositionAtom={currentPositionAtom}
        />
      )}

      <Grid
        container
        rowGap={1.5}
        justifyContent="center"
        alignItems="center"
        paddingLeft={{ xs: 0.5, sm: showEvaluationBar ? 2 : 0 }}
        size="grow"
      >
        <PlayerHeader
          color={boardOrientation === Color.White ? Color.Black : Color.White}
          gameAtom={gameAtom}
          player={boardOrientation === Color.White ? blackPlayer : whitePlayer}
        />

        <Grid
          container
          justifyContent="center"
          alignItems="center"
          ref={boardRef}
          size={12}
        >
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
        </Grid>

        <PlayerHeader
          color={boardOrientation}
          gameAtom={gameAtom}
          player={boardOrientation === Color.White ? whitePlayer : blackPlayer}
        />
      </Grid>
    </Grid>
  );
}
