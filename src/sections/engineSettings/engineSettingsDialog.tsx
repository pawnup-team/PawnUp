import Slider from "@/components/slider";
import { EngineName } from "@/types/enums";
import Modal from "@/components/Modal";
import {
  engineNameAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  engineWorkersNbAtom,
} from "../analysis/states";
import ArrowOptions from "./arrowOptions";
import { useAtomLocalStorage } from "@/hooks/useAtomLocalStorage";
import { useEffect } from "react";
import { isEngineSupported } from "@/lib/engine/shared";
import { Stockfish18 } from "@/lib/engine/stockfish18";
import { useAtom } from "jotai";
import {
  boardHueAtom,
  boardSchemeAtom,
  parseBoardScheme,
  pieceSetAtom,
} from "@/components/board/states";
import { boardSchemes } from "@/theme/tokens";
import Image from "next/image";
import {
  DEFAULT_ENGINE,
  ENGINE_LABELS,
  PIECE_SETS,
  STRONGEST_ENGINE,
} from "@/constants";
import { getRecommendedWorkersNb } from "@/lib/engine/worker";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function EngineSettingsDialog({ open, onClose }: Props) {
  const [depth, setDepth] = useAtomLocalStorage(
    "engine-depth",
    engineDepthAtom
  );
  const [multiPv, setMultiPv] = useAtomLocalStorage(
    "engine-multi-pv",
    engineMultiPvAtom
  );
  const [engineName, setEngineName] = useAtomLocalStorage(
    "engine-name",
    engineNameAtom
  );
  const [boardHue, setBoardHue] = useAtom(boardHueAtom);
  const [pieceSet, setPieceSet] = useAtom(pieceSetAtom);
  const [boardScheme, setBoardScheme] = useAtom(boardSchemeAtom);
  const [engineWorkersNb, setEngineWorkersNb] = useAtom(engineWorkersNbAtom);

  useEffect(() => {
    if (!isEngineSupported(engineName)) {
      if (Stockfish18.isSupported()) {
        setEngineName(EngineName.Stockfish18Lite);
      } else {
        setEngineName(EngineName.Stockfish11);
      }
    }
  }, [setEngineName, engineName]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      wide
      actions={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto]">
          <p className="text-sm">
            {ENGINE_LABELS[DEFAULT_ENGINE].small} is the default engine if your
            device support its requirements. It offers the best balance between
            speed and strength. {ENGINE_LABELS[STRONGEST_ENGINE].small} is the
            strongest engine available, note that it requires a one time
            download of {ENGINE_LABELS[STRONGEST_ENGINE].sizeMb}MB and is much
            more compute intensive.
          </p>
          <label className="fieldset">
            <span className="fieldset-legend">Engine</span>
            <select
              className="select w-64 max-w-full"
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
        </div>

        <Slider
          label="Maximum depth"
          value={depth}
          setValue={setDepth}
          min={10}
          max={30}
          marksFilter={2}
        />

        <Slider
          label="Number of lines"
          value={multiPv}
          setValue={setMultiPv}
          min={2}
          max={6}
          marksFilter={1}
        />

        <ArrowOptions />

        <Slider
          label="Board hue"
          value={boardHue}
          setValue={setBoardHue}
          min={0}
          max={360}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Piece set</legend>
            <div className="flex flex-wrap gap-2">
              {PIECE_SETS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={pieceSet === name}
                  onClick={() =>
                    setPieceSet(name as (typeof PIECE_SETS)[number])
                  }
                  className={`btn btn-sm ${pieceSet === name ? "btn-primary" : "btn-outline"}`}
                >
                  <Image
                    loading="lazy"
                    src={`/piece/${name}/bN.svg`}
                    alt=""
                    width={20}
                    height={20}
                    className="dark:hidden"
                  />
                  <Image
                    loading="lazy"
                    src={`/piece/${name}/wN.svg`}
                    alt=""
                    width={20}
                    height={20}
                    className="hidden dark:block"
                  />
                  {name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">Board colours</legend>
            <div className="flex flex-wrap gap-2">
              {Object.values(boardSchemes).map(({ id, label, light, dark }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={boardScheme === id}
                  onClick={() => setBoardScheme(parseBoardScheme(id))}
                  className={`btn btn-sm ${boardScheme === id ? "btn-primary" : "btn-outline"}`}
                >
                  <span
                    aria-hidden
                    className="grid grid-cols-[12px_12px] overflow-hidden rounded-[3px] border border-base-300"
                  >
                    <span className="size-3" style={{ background: light }} />
                    <span className="size-3" style={{ background: dark }} />
                    <span className="size-3" style={{ background: dark }} />
                    <span className="size-3" style={{ background: light }} />
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <Slider
          label="Number of threads"
          value={engineWorkersNb}
          setValue={setEngineWorkersNb}
          min={1}
          max={12}
          marksFilter={1}
          infoContent={
            <>
              More threads means faster analysis, but only if your device can
              handle them, otherwise it may have the opposite effect. The
              estimated optimal value for your device is{" "}
              {getRecommendedWorkersNb()}. Due to privacy restrictions in some
              browsers, this value might be underestimated. Don&apos;t hesitate
              to try different values to find the best one for your device.
            </>
          }
        />
      </div>
    </Modal>
  );
}
