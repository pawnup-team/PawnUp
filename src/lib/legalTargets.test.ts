import { describe, expect, it } from "vitest";
import { legalTargets } from "./legalTargets";

const sorted = (squares: string[]) => [...squares].sort();

describe("legalTargets", () => {
  it("separates a capture from a quiet move", () => {
    // 1. e4 d5: the e4 pawn may push to e5 or capture on d5
    const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2";
    const { quiet, captures } = legalTargets(fen, "e4", "w");
    expect(quiet).toEqual(["e5"]);
    expect(captures).toEqual(["d5"]);
  });

  it("marks en passant on the square the pawn moves to", () => {
    const fen = "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
    const { quiet, captures } = legalTargets(fen, "e5", "w");
    expect(quiet).toEqual(["e6"]);
    expect(captures).toEqual(["d6"]); // d6 is empty: the captured pawn is on d5
  });

  it("marks a capturing promotion once, and a quiet promotion as quiet", () => {
    const fen = "1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1";
    const { quiet, captures } = legalTargets(fen, "a7", true);
    expect(captures).toEqual(["b8"]); // not four times, once per promotion piece
    expect(quiet).toEqual(["a8"]);
  });

  it("offers a pinned piece nothing it may not do", () => {
    // the bishop on e2 is pinned to its king by the rook on e8, and d3 is attackable
    const fen = "4r1k1/8/8/8/8/3p4/4B3/4K3 w - - 0 1";
    expect(legalTargets(fen, "e2", "w")).toEqual({ quiet: [], captures: [] });
  });

  it("offers no hints for the opponent's pieces or when canMove forbids it", () => {
    const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2";
    expect(legalTargets(fen, "d5", "w")).toEqual({ quiet: [], captures: [] }); // Black's pawn
    expect(legalTargets(fen, "e4", "b")).toEqual({ quiet: [], captures: [] }); // you are Black
    expect(legalTargets(fen, "e4", false)).toEqual({ quiet: [], captures: [] });
    expect(legalTargets(fen, "e4", true).captures).toEqual(["d5"]); // both sides may move
    expect(sorted(legalTargets(fen, "g1", "w").quiet)).toEqual([
      "e2",
      "f3",
      "h3",
    ]);
  });

  it("offers nothing on an empty square or after the Game is over", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(legalTargets(start, "e4", true)).toEqual({
      quiet: [],
      captures: [],
    });
    const mated =
      "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(legalTargets(mated, "e2", true)).toEqual({
      quiet: [],
      captures: [],
    });
  });
});
