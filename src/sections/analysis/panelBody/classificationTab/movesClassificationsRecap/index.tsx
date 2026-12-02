import { usePlayersData } from "@/hooks/usePlayersData";
import { gameAtom, gameEvalAtom } from "../../../states";
import { MoveClassification } from "@/types/enums";
import ClassificationRow from "./classificationRow";
import { useAtomValue } from "jotai";

export default function MovesClassificationsRecap() {
  const { white, black } = usePlayersData(gameAtom);
  const gameEval = useAtomValue(gameEvalAtom);

  if (!gameEval?.positions.length) return null;

  return (
    <div className="flex h-full max-h-[22rem] w-1/2 flex-wrap content-center items-center justify-center gap-y-2 overflow-y-auto">
      <div className="flex w-full flex-nowrap items-center justify-evenly">
        <span className="w-48 truncate text-center text-[0.9rem]">
          {white.name}
        </span>
        <span className="w-28" />
        <span className="w-48 truncate text-center text-[0.9rem]">
          {black.name}
        </span>
      </div>

      {sortedMoveClassfications.map((classification) => (
        <ClassificationRow
          key={classification}
          classification={classification}
        />
      ))}
    </div>
  );
}

export const sortedMoveClassfications = [
  MoveClassification.Splendid,
  MoveClassification.Perfect,
  MoveClassification.Best,
  MoveClassification.Excellent,
  MoveClassification.Okay,
  MoveClassification.Opening,
  MoveClassification.Inaccuracy,
  MoveClassification.Mistake,
  MoveClassification.Blunder,
];
