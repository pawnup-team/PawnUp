import { useAtomValue } from "jotai";
import {
  enginePlayNameAtom,
  gameAtom,
  isGameInProgressAtom,
  playerColorAtom,
} from "./states";
import { Color } from "@/types/enums";
import { setGameHeaders } from "@/lib/chess";
import { ENGINE_LABELS } from "@/constants";
import {
  describeTermination,
  deriveTermination,
  Termination,
} from "@/lib/termination";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useNav } from "@/hooks/useRouter";

export default function GameRecap() {
  const game = useAtomValue(gameAtom);
  const playerColor = useAtomValue(playerColorAtom);
  const engineName = useAtomValue(enginePlayNameAtom);
  const isGameInProgress = useAtomValue(isGameInProgressAtom);
  const { addGame } = useGameDatabase();
  const router = useNav();

  if (isGameInProgress || !game.history().length) return null;

  const getResultLabel = () => {
    const resigned = game.isGameOver() ? undefined : playerColor;
    const end = deriveTermination(game, { resigned });
    if (!end) return "";
    if (end.termination === Termination.Resignation) return "You resigned";

    const opponentName = ENGINE_LABELS[engineName].small;
    return describeTermination(end, {
      white: playerColor === Color.White ? "You" : opponentName,
      black: playerColor === Color.Black ? "You" : opponentName,
    });
  };

  const handleOpenGameAnalysis = async () => {
    const gameToAnalysis = setGameHeaders(game, {
      resigned: !game.isGameOver() ? playerColor : undefined,
    });
    const gameId = await addGame(gameToAnalysis);

    router.push({ pathname: "/analysis", query: { gameId } });
  };

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <p>{getResultLabel()}</p>
      <button
        type="button"
        className="btn btn-outline"
        onClick={handleOpenGameAnalysis}
      >
        Open game analysis
      </button>
    </div>
  );
}
