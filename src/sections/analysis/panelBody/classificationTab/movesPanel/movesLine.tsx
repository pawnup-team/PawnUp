import { MoveClassification } from "@/types/enums";
import MoveItem from "./moveItem";

interface Props {
  moves: { san: string; moveClassification?: MoveClassification }[];
  moveNb: number;
}

export default function MovesLine({ moves, moveNb }: Props) {
  return (
    <div className="flex w-full flex-nowrap items-center justify-evenly">
      <span className="w-8 text-[0.9rem]">{moveNb}.</span>

      <MoveItem {...moves[0]} moveIdx={(moveNb - 1) * 2 + 1} moveColor="w" />

      {moves[1] ? (
        <MoveItem {...moves[1]} moveIdx={(moveNb - 1) * 2 + 2} moveColor="b" />
      ) : (
        <div className="w-20" />
      )}
    </div>
  );
}
