import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useAtomValue } from "jotai";
import { gameAtom } from "../states";
import { gameInfo } from "@/lib/gameInfo";

export default function GamePanel() {
  const { gameFromUrl } = useGameDatabase();
  const game = useAtomValue(gameAtom);
  const gameHeaders = game.getHeaders();

  const hasGameInfo =
    gameFromUrl !== undefined ||
    (!!gameHeaders.White && gameHeaders.White !== "?");

  if (!hasGameInfo) return null;

  const info = gameInfo({
    site: gameFromUrl?.site || gameHeaders.Site,
    date: gameFromUrl?.date || gameHeaders.Date,
    result: gameFromUrl?.result || gameHeaders.Result,
    termination: gameFromUrl?.termination || gameHeaders.Termination,
  });
  const cells: [string, string][] = [
    ["Site", info.site],
    ["Date", info.date],
    ["Result", info.result],
    ...(info.termination
      ? [["Termination", info.termination] as [string, string]]
      : []),
  ];

  return (
    <div className="flex w-[92%] flex-wrap items-center justify-evenly gap-x-6 gap-y-1">
      {cells.map(([label, value]) => (
        <p
          key={label}
          className="flex-1 basis-full text-center text-[0.9rem] sm:basis-0"
        >
          {label}: {value}
        </p>
      ))}
    </div>
  );
}
