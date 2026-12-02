import { sideColors } from "@/theme/tokens";
import { PrimitiveAtom, atom, useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { getEvaluationBarValue } from "@/lib/chess";
import { Color } from "@/types/enums";
import { CurrentPosition } from "@/types/eval";

interface Props {
  height: number;
  boardOrientation?: Color;
  currentPositionAtom?: PrimitiveAtom<CurrentPosition>;
}

export default function EvaluationBar({
  height,
  boardOrientation,
  currentPositionAtom = atom({}),
}: Props) {
  const [evalBar, setEvalBar] = useState({
    whiteBarPercentage: 50,
    label: "0.0",
  });
  const position = useAtomValue(currentPositionAtom);

  useEffect(() => {
    const bestLine = position?.eval?.lines[0];
    if (!position.eval || !bestLine || bestLine.depth < 6) return;

    const evalBar = getEvaluationBarValue(position.eval);
    setEvalBar(evalBar);
  }, [position]);

  const whiteBottom = boardOrientation === Color.White;
  const topPct = whiteBottom
    ? 100 - evalBar.whiteBarPercentage
    : evalBar.whiteBarPercentage;
  const full = evalBar.whiteBarPercentage === 100;
  const topLabel =
    (evalBar.whiteBarPercentage < 50 && whiteBottom) ||
    (evalBar.whiteBarPercentage >= 50 && !whiteBottom);
  const bottomLabel =
    (evalBar.whiteBarPercentage >= 50 && whiteBottom) ||
    (evalBar.whiteBarPercentage < 50 && !whiteBottom);

  return (
    <div
      className="flex w-[1.6rem] flex-col items-center justify-center rounded-[3px] border border-base-300 sm:w-8 sm:rounded-[5px]"
      style={{ height }}
    >
      <div
        className={`w-full text-center text-[0.9rem] sm:text-base ${
          full
            ? "rounded-[3px] sm:rounded-[5px]"
            : "rounded-t-[3px] sm:rounded-t-[5px]"
        }`}
        style={{
          backgroundColor: whiteBottom ? sideColors.black : sideColors.white,
          color: whiteBottom ? "white" : "black",
          transition: "height 1s",
          height: `${topPct}%`,
        }}
      >
        {topLabel ? evalBar.label : ""}
      </div>

      <div
        className={`flex w-full items-end text-center text-[0.9rem] sm:text-base ${
          full
            ? "rounded-[3px] sm:rounded-[5px]"
            : "rounded-b-[3px] sm:rounded-b-[5px]"
        }`}
        style={{
          backgroundColor: whiteBottom ? sideColors.white : sideColors.black,
          color: whiteBottom ? "black" : "white",
          transition: "height 1s",
          height: `${100 - topPct}%`,
        }}
      >
        <span className="w-full">{bottomLabel ? evalBar.label : ""}</span>
      </div>
    </div>
  );
}
