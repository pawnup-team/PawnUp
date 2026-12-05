import { useGameDatabase } from "@/hooks/useGameDatabase";
import { getGameFromPgn } from "@/lib/chess";
import { GameOrigin } from "@/types/enums";
import Modal from "@/components/Modal";
import { Chess } from "chess.js";
import { useRef, useState } from "react";
import GamePgnInput from "./gamePgnInput";
import ChessComInput from "./chessComInput";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import LichessInput from "./lichessInput";
import { useSetAtom } from "jotai";
import { boardOrientationAtom } from "../analysis/states";

interface Props {
  open: boolean;
  onClose: () => void;
  setGame?: (game: Chess) => Promise<void>;
}

export default function NewGameDialog({ open, onClose, setGame }: Props) {
  const [pgn, setPgn] = useState("");
  const [gameOrigin, setGameOrigin] = useLocalStorage(
    "preferred-game-origin",
    GameOrigin.ChessCom
  );
  const [parsingError, setParsingError] = useState("");
  const parsingErrorTimeout = useRef<NodeJS.Timeout | null>(null);
  const setBoardOrientation = useSetAtom(boardOrientationAtom);
  const { addGame } = useGameDatabase();

  const handleAddGame = async (pgn: string, boardOrientation?: boolean) => {
    if (!pgn) return;

    try {
      const gameToAdd = getGameFromPgn(pgn);

      if (setGame) {
        await setGame(gameToAdd);
      } else {
        await addGame(gameToAdd);
      }

      setBoardOrientation(boardOrientation ?? true);
      handleClose();
    } catch (error) {
      console.error(error);

      if (parsingErrorTimeout.current) {
        clearTimeout(parsingErrorTimeout.current);
      }

      setParsingError(
        error instanceof Error
          ? `${error.message} !`
          : "Invalid PGN: unknown error !"
      );

      parsingErrorTimeout.current = setTimeout(() => {
        setParsingError("");
      }, 3000);
    }
  };

  const handleClose = () => {
    setPgn("");
    setParsingError("");
    if (parsingErrorTimeout.current) {
      clearTimeout(parsingErrorTimeout.current);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={setGame ? "Load a game" : "Add a game to your saved games"}
      wide
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          {gameOrigin === GameOrigin.Pgn && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleAddGame(pgn)}
            >
              Add
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="fieldset">
          <span className="fieldset-legend">Game origin</span>
          <select
            className="select w-40"
            value={gameOrigin ?? ""}
            onChange={(e) => {
              setGameOrigin(e.target.value as GameOrigin);
              setParsingError("");
            }}
          >
            {Object.entries(gameOriginLabel).map(([origin, label]) => (
              <option key={origin} value={origin}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {gameOrigin === GameOrigin.Pgn && (
          <GamePgnInput pgn={pgn} setPgn={setPgn} />
        )}

        {gameOrigin === GameOrigin.ChessCom && (
          <ChessComInput onSelect={handleAddGame} />
        )}

        {gameOrigin === GameOrigin.Lichess && (
          <LichessInput onSelect={handleAddGame} />
        )}

        {parsingError && (
          <div role="alert" className="toast toast-center z-[60]">
            <div className="alert alert-error">
              <span>{parsingError}</span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                aria-label="Dismiss"
                onClick={() => setParsingError("")}
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

const gameOriginLabel: Record<GameOrigin, string> = {
  [GameOrigin.ChessCom]: "Chess.com",
  [GameOrigin.Lichess]: "Lichess.org",
  [GameOrigin.Pgn]: "PGN",
};
