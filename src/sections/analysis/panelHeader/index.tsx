import { Icon } from "@iconify/react";
import GamePanel from "./gamePanel";
import LoadGame from "./loadGame";
import AnalyzeButton from "./analyzeButton";
import LinearProgressBar from "@/components/LinearProgressBar";
import { useAtomValue } from "jotai";
import { evaluationProgressAtom } from "../states";

export default function PanelHeader() {
  const evaluationProgress = useAtomValue(evaluationProgressAtom);

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex items-center justify-center gap-2">
        <Icon icon="streamline:clipboard-check" height={24} />
        <h2 className="text-xl font-bold">Game Analysis</h2>
      </div>

      <div className="flex w-full flex-wrap items-center justify-center gap-x-12 gap-y-4">
        <GamePanel />
        <LoadGame />
        <AnalyzeButton />
        <LinearProgressBar value={evaluationProgress} label="Analyzing..." />
      </div>
    </div>
  );
}
