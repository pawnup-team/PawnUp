import { getLichessUserRecentGames } from "@/lib/lichess";
import UserGames from "./userGames";

interface Props {
  onSelect: (pgn: string, boardOrientation?: boolean) => void;
}

export default function LichessInput({ onSelect }: Props) {
  return (
    <UserGames
      onSelect={onSelect}
      storageKey="lichess-username"
      queryKey="LichessUserGames"
      label="Enter your Lichess username..."
      debounceMs={500}
      fetchGames={getLichessUserRecentGames}
    />
  );
}
