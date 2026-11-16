import { PIECE_SETS } from "@/constants";
import {
  BoardScheme,
  BoardSchemeId,
  DEFAULT_BOARD_SCHEME,
  boardSchemes,
} from "@/theme/tokens";
import { useAtomValue } from "jotai";
import { atomWithStorage, createJSONStorage } from "jotai/utils";

export type PieceSet = (typeof PIECE_SETS)[number];
export const DEFAULT_PIECE_SET: PieceSet = "maestro";

export const parsePieceSet = (value: unknown): PieceSet =>
  PIECE_SETS.find((set) => set === value) ?? DEFAULT_PIECE_SET;

// A saved set that was removed from the app falls back to the default.
const storage = createJSONStorage<PieceSet>(() => localStorage);
export const pieceSetAtom = atomWithStorage<PieceSet>(
  "pieceSet",
  DEFAULT_PIECE_SET,
  {
    ...storage,
    getItem: (key, initial) => parsePieceSet(storage.getItem(key, initial)),
  }
);
export const boardHueAtom = atomWithStorage("boardHue", 0);

export const parseBoardScheme = (value: unknown): BoardSchemeId =>
  (Object.keys(boardSchemes) as BoardSchemeId[]).find((id) => id === value) ??
  DEFAULT_BOARD_SCHEME;

const schemeStorage = createJSONStorage<BoardSchemeId>(() => localStorage);
export const boardSchemeAtom = atomWithStorage<BoardSchemeId>(
  "boardScheme",
  DEFAULT_BOARD_SCHEME,
  {
    ...schemeStorage,
    getItem: (key, initial) =>
      parseBoardScheme(schemeStorage.getItem(key, initial)),
  }
);

/** The colours of the board scheme the user has chosen. */
export const useBoardScheme = (): BoardScheme =>
  boardSchemes[useAtomValue(boardSchemeAtom)];
