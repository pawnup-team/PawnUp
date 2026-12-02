import Slider from "@/components/slider";
import { Color, EngineName } from "@/types/enums";
import Modal from "@/components/Modal";
import { useAtomLocalStorage } from "@/hooks/useAtomLocalStorage";
import { useAtom, useSetAtom } from "jotai";
import {
  engineEloAtom,
  playerColorAtom,
  isGameInProgressAtom,
  gameAtom,
  enginePlayNameAtom,
} from "../states";
import { useChessActions } from "@/hooks/useChessActions";
import { useEffect, useState } from "react";
import { isEngineSupported } from "@/lib/engine/shared";
import { Stockfish18 } from "@/lib/engine/stockfish18";
import { DEFAULT_ENGINE, ENGINE_LABELS, STRONGEST_ENGINE } from "@/constants";
import { getGameFromPgn } from "@/lib/chess";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function GameSettingsDialog({ open, onClose }: Props) {
  const [engineElo, setEngineElo] = useAtomLocalStorage(
    "engine-elo",
    engineEloAtom
  );
  const [engineName, setEngineName] = useAtomLocalStorage(
    "engine-play-name",
    enginePlayNameAtom
  );
  const [playerColor, setPlayerColor] = useAtom(playerColorAtom);
  const setIsGameInProgress = useSetAtom(isGameInProgressAtom);
  const { reset: resetGame } = useChessActions(gameAtom);
  const [startingPositionInput, setStartingPositionInput] = useState("");
  const [parsingError, setParsingError] = useState("");

  const handleGameStart = () => {
    setParsingError("");

    try {
      const input = startingPositionInput.trim();
      const startingFen = input.startsWith("[")
        ? getGameFromPgn(input).fen()
        : input || undefined;

      resetGame({
        white: {
          name:
            playerColor === Color.White
              ? "You"
              : ENGINE_LABELS[engineName].small,
          rating: playerColor === Color.White ? undefined : engineElo,
        },
        black: {
          name:
            playerColor === Color.Black
              ? "You"
              : ENGINE_LABELS[engineName].small,
          rating: playerColor === Color.Black ? undefined : engineElo,
        },
        fen: startingFen,
      });
    } catch (error) {
      console.error(error);
      setParsingError(
        error instanceof Error
          ? `${error.message} !`
          : "Unknown error while parsing input !"
      );
      return;
    }

    setIsGameInProgress(true);
    handleClose();
  };

  useEffect(() => {
    if (!isEngineSupported(engineName)) {
      if (Stockfish18.isSupported()) {
        setEngineName(EngineName.Stockfish18Lite);
      } else {
        setEngineName(EngineName.Stockfish11);
      }
    }
  }, [setEngineName, engineName]);

  const handleClose = () => {
    onClose();
    setStartingPositionInput("");
    setParsingError("");
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Set game parameters"
      wide
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGameStart}
          >
            Start game
          </button>
        </>
      }
    >
      <p>
        {ENGINE_LABELS[DEFAULT_ENGINE].small} is the default engine if your
        device support its requirements. It offers the best balance between
        speed and strength. {ENGINE_LABELS[STRONGEST_ENGINE].small} is the
        strongest engine available, note that it requires a one time download of
        75MB.
      </p>
      <div className="mt-6 flex flex-col items-center gap-5">
        <label className="fieldset">
          <span className="fieldset-legend">Engine</span>
          <select
            className="select w-72 max-w-full"
            value={engineName}
            onChange={(e) => setEngineName(e.target.value as EngineName)}
          >
            {Object.values(EngineName).map((engine) => (
              <option
                key={engine}
                value={engine}
                disabled={!isEngineSupported(engine)}
              >
                {ENGINE_LABELS[engine].full}
              </option>
            ))}
          </select>
        </label>

        <Slider
          label="Engine Elo"
          value={engineElo}
          setValue={setEngineElo}
          min={1320}
          max={3190}
          step={10}
          marksFilter={374}
        />

        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="toggle"
            checked={playerColor === Color.White}
            onChange={(e) =>
              setPlayerColor(e.target.checked ? Color.White : Color.Black)
            }
          />
          {playerColor === Color.White
            ? "You play as White"
            : "You play as Black"}
        </label>

        <label className="fieldset w-full">
          <span className="fieldset-legend">
            Optional starting position (FEN or PGN)
          </span>
          <textarea
            className="textarea w-full"
            rows={3}
            value={startingPositionInput}
            onChange={(e) => setStartingPositionInput(e.target.value)}
          />
        </label>

        {parsingError && (
          <p role="alert" className="text-center text-error">
            {parsingError}
          </p>
        )}
      </div>
    </Modal>
  );
}
