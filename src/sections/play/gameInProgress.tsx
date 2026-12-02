import { useAtom, useAtomValue } from "jotai";
import { useEffect } from "react";
import { gameAtom, isGameInProgressAtom, playerColorAtom } from "./states";
import UndoMoveButton from "./undoMoveButton";

/** The side panel while a game against the engine is under way: status, Undo, Resign. */
export default function GameInProgress() {
  const game = useAtomValue(gameAtom);
  const playerColor = useAtomValue(playerColorAtom);
  const [isGameInProgress, setIsGameInProgress] = useAtom(isGameInProgressAtom);

  useEffect(() => {
    if (game.isGameOver()) setIsGameInProgress(false);
  }, [game, setIsGameInProgress]);

  if (!isGameInProgress) return null;

  const isPlayersMove = game.turn() === playerColor;

  return (
    <div className="flex w-full flex-col gap-6">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-3"
      >
        <p className="text-xl font-bold">Game in progress</p>
        <span
          className={`badge badge-lg ${
            isPlayersMove ? "badge-primary" : "badge-outline"
          }`}
        >
          {isPlayersMove ? "Your move" : "Engine is thinking"}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        <UndoMoveButton />
        <button
          type="button"
          className="btn btn-outline btn-error w-full"
          onClick={() => setIsGameInProgress(false)}
        >
          Resign
        </button>
      </div>
    </div>
  );
}
