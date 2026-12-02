"use client";

import Board from "@/sections/play/board";
import GameInProgress from "@/sections/play/gameInProgress";
import GameRecap from "@/sections/play/gameRecap";
import GameSettingsButton from "@/sections/play/gameSettings/gameSettingsButton";
import { isGameInProgressAtom } from "@/sections/play/states";
import { useAtomValue } from "jotai";

export default function Play() {
  const isGameInProgress = useAtomValue(isGameInProgressAtom);

  return (
    <div className="pu-enter flex flex-col items-stretch gap-6 md:flex-row md:gap-8">
      <Board />

      {/* the whole right side, the same before and during a game */}
      <section
        aria-label="Game controls"
        className="pu-card flex min-w-0 flex-1 flex-col items-center justify-center gap-6 p-6 sm:p-8"
      >
        {!isGameInProgress && (
          <div className="text-center">
            <h1 className="mb-2 text-3xl font-extrabold sm:text-4xl">
              Play the computer
            </h1>
            <p className="text-base-content/70">
              Set the engine&apos;s strength, then start a game.
            </p>
          </div>
        )}
        <div className="w-full max-w-md">
          <GameInProgress />
        </div>
        {!isGameInProgress && <GameSettingsButton />}
        <GameRecap />
      </section>
    </div>
  );
}
