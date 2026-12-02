import type { HTMLAttributes } from "react";
import { useAtomValue } from "jotai";
import { boardAtom, gameAtom, gameEvalAtom } from "../../states";
import PlayersMetric from "./playersMetric";
import MoveInfo from "./moveInfo";
import Opening from "./opening";
import EngineLines from "./engineLines";

export default function AnalysisTab(props: HTMLAttributes<HTMLDivElement>) {
  const gameEval = useAtomValue(gameEvalAtom);
  const game = useAtomValue(gameAtom);
  const board = useAtomValue(boardAtom);

  const boardHistory = board.history();
  const gameHistory = game.history();

  const isGameOver =
    boardHistory.length > 0 &&
    (board.isCheckmate() ||
      board.isDraw() ||
      boardHistory.join() === gameHistory.join());

  return (
    <div
      {...props}
      className={`w-full flex-wrap items-center gap-4 lg:px-[calc(4%-2rem)] ${
        gameEval ? "lg:my-2 lg:flex-nowrap lg:justify-start" : ""
      } justify-center ${props.hidden ? "hidden" : "flex"}`}
    >
      <div
        className={`flex flex-col items-center justify-center gap-y-2 ${
          gameEval ? "min-w-[min(25rem,95vw)]" : ""
        }`}
      >
        {gameEval && (
          <PlayersMetric
            title="Accuracy"
            whiteValue={`${gameEval.accuracy.white.toFixed(1)} %`}
            blackValue={`${gameEval.accuracy.black.toFixed(1)} %`}
          />
        )}

        {gameEval?.estimatedElo && (
          <PlayersMetric
            title="Estimated Elo"
            whiteValue={Math.round(gameEval.estimatedElo.white)}
            blackValue={Math.round(gameEval.estimatedElo.black)}
          />
        )}

        <MoveInfo />

        <Opening />

        {isGameOver && (
          <p className="truncate text-center text-[0.9rem]">Game is over</p>
        )}
      </div>

      <EngineLines fill={!gameEval} />
    </div>
  );
}
