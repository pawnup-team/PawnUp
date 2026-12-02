import type React from "react";
import { LoadedGame } from "@/types/game";
import TimeControlChip from "./timeControlChip";
import MovesNbChip from "./movesNbChip";
import DateChip from "./dateChip";
import GameResultChip from "./gameResultChip";

interface Props {
  game: LoadedGame;
  onClick: () => void;
  perspectiveUserColor: "white" | "black";
}

export const GameItem: React.FC<Props> = ({
  game,
  onClick,
  perspectiveUserColor,
}) => {
  const { white, black, result, timeControl, date, movesNb } = game;

  const whiteWon = result === "1-0";
  const blackWon = result === "0-1";

  return (
    <li className="mb-3">
      <button
        type="button"
        onClick={onClick}
        className="pu-card pu-lift w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-base-200"
      >
        <div className="mb-2 flex items-center gap-2 sm:gap-3">
          <span
            className={`truncate font-bold ${
              whiteWon ? "text-success" : blackWon ? "opacity-70" : "opacity-80"
            }`}
          >
            {formatPlayerName(white)} ({white.rating})
          </span>
          <span className="text-sm font-medium text-base-content/70">vs</span>
          <span
            className={`truncate font-bold ${
              blackWon ? "text-success" : whiteWon ? "opacity-70" : "opacity-80"
            }`}
          >
            {formatPlayerName(black)} ({black.rating})
          </span>
          <GameResultChip
            result={result}
            perspectiveUserColor={perspectiveUserColor}
          />
        </div>
        <div className="flex items-center gap-2">
          <TimeControlChip timeControl={timeControl} />
          <MovesNbChip movesNb={movesNb} />
          <DateChip date={date} />
        </div>
      </button>
    </li>
  );
};

const formatPlayerName = (player: LoadedGame["white"]) => {
  return player.title ? `${player.title} ${player.name}` : player.name;
};
