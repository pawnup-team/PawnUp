import { describe, expect, it } from "vitest";
import { gameOverSummary } from "./summary";

describe("gameOverSummary", () => {
  it("tells the winner and the loser apart, and says why", () => {
    expect(gameOverSummary("1-0", "checkmate", "w")).toEqual({
      outcome: "won",
      headline: "You won",
      detail: "White won by checkmate",
    });
    expect(gameOverSummary("1-0", "checkmate", "b")).toMatchObject({
      outcome: "lost",
      headline: "You lost",
    });
    expect(gameOverSummary("0-1", "resignation", "b")).toMatchObject({
      outcome: "won",
      detail: "Black won by resignation",
    });
  });

  it("words the clock and abandonment endings", () => {
    expect(gameOverSummary("0-1", "timeout", "w").detail).toBe(
      "Black won on time"
    );
    expect(gameOverSummary("1-0", "abandonment", "b").detail).toBe(
      "White won by abandonment"
    );
  });

  it("a draw is a draw for both, with its Termination", () => {
    expect(gameOverSummary("1/2-1/2", "stalemate", "w")).toEqual({
      outcome: "draw",
      headline: "Draw",
      detail: "Draw by stalemate",
    });
    expect(
      gameOverSummary("1/2-1/2", "insufficient_material", "b").detail
    ).toBe("Draw by insufficient material");
  });

  it("does not guess a winner when it does not know the receiver's color", () => {
    expect(gameOverSummary("1-0", "checkmate", null)).toMatchObject({
      outcome: "over",
      headline: "Game over",
    });
  });

  it("copes with a Result or Termination it has not heard of", () => {
    expect(gameOverSummary("2-0", "mystery", "w")).toMatchObject({
      outcome: "over",
    });
  });
});
