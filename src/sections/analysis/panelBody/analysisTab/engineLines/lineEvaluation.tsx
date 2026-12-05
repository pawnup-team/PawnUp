import { sideColors } from "@/theme/tokens";
import { LineEval } from "@/types/eval";
import { useAtomValue } from "jotai";
import { boardAtom } from "../../../states";
import { getLineEvalLabel, moveLineUciToSan } from "@/lib/chess";
import { useChessActions } from "@/hooks/useChessActions";
import PrettyMoveSan from "@/components/prettyMoveSan";

interface Props {
  line: LineEval;
}

export default function LineEvaluation({ line }: Props) {
  const board = useAtomValue(boardAtom);
  const { addMoves } = useChessActions(boardAtom);
  const lineLabel = getLineEvalLabel(line);

  const isBlackCp =
    (line.cp !== undefined && line.cp < 0) ||
    (line.mate !== undefined && line.mate < 0);

  const showSkeleton = line.depth < 6;

  const uciToSan = moveLineUciToSan(board.fen());
  const turn = board.turn();

  const getColorFromMoveIdx = (moveIdx: number): "w" | "b" => {
    const moveColor = moveIdx % 2 === 0 ? turn : turn === "w" ? "b" : "w";
    return moveColor;
  };

  return (
    <li className="flex items-center">
      <span
        className="mr-3 my-1 w-14 min-w-14 overflow-visible rounded-[5px] border border-base-300 py-0.5 text-center text-[0.8rem] font-medium whitespace-nowrap"
        style={{
          backgroundColor: isBlackCp ? sideColors.black : sideColors.white,
          color: isBlackCp ? sideColors.white : sideColors.black,
        }}
      >
        {showSkeleton ? (
          <span className="skeleton block h-4 w-full" />
        ) : (
          lineLabel
        )}
      </span>

      <span className="w-0 min-w-0 flex-1 truncate text-[0.9rem]">
        {showSkeleton ? (
          <span className="skeleton inline-block h-4 w-80 max-w-full align-middle" />
        ) : (
          line.pv.map((uci, i) => {
            const san = uciToSan(uci);
            const moveColor = getColorFromMoveIdx(i);

            return (
              <PrettyMoveSan
                key={i}
                san={san}
                color={moveColor}
                additionalText={i < line.pv.length - 1 ? "," : ""}
                className={`cursor-pointer transition-opacity hover:opacity-50 ${i ? "ml-1" : ""}`}
                onClick={() => {
                  addMoves(line.pv.slice(0, i + 1));
                }}
              />
            );
          })
        )}
      </span>
    </li>
  );
}
