import { useAtomValue } from "jotai";
import { currentPositionAtom } from "../../states";

export default function Opening() {
  const position = useAtomValue(currentPositionAtom);

  const lastMove = position?.lastMove;
  if (!lastMove) return null;

  const opening = position?.eval?.opening || position.opening;

  if (!opening) {
    return <div className="skeleton h-5 w-48 max-w-[7vw] min-w-24" />;
  }

  return <p className="max-w-80 text-center text-[0.9rem]">{opening}</p>;
}
