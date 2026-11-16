import { describe, expect, it } from "vitest";
import { DEFAULT_PIECE_SET, parsePieceSet } from "./states";

describe("parsePieceSet", () => {
  it("keeps a set that still exists", () => {
    expect(parsePieceSet("cburnett")).toBe("cburnett");
  });
  it("falls back to the default for a removed or garbage value", () => {
    expect(parsePieceSet("alpha")).toBe(DEFAULT_PIECE_SET);
    expect(parsePieceSet(undefined)).toBe(DEFAULT_PIECE_SET);
  });
});
