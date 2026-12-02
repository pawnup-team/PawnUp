import { getChessComUserRecentGames } from "@/lib/chessCom";
import UserGames from "./userGames";

interface Props {
  onSelect: (pgn: string, boardOrientation?: boolean) => void;
}

export default function ChessComInput({ onSelect }: Props) {
  return (
    <UserGames
      onSelect={onSelect}
      storageKey="chesscom-username"
      queryKey="CCUserGames"
      label="Enter your Chess.com username..."
      debounceMs={300}
      fetchGames={getChessComUserRecentGames}
    />
  );
}
