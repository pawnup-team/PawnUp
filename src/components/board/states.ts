import { PIECE_SETS } from "@/constants";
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
