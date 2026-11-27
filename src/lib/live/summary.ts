import { describeTermination, Result, Termination } from "@/lib/termination";
import type { ColorCode } from "@/types/live";

export interface GameOverSummary {
  outcome: "won" | "lost" | "draw" | "over";
  /** "You won", "You lost", "Draw" */
  headline: string;
  /** the Termination in plain words: "White won by checkmate", "Draw by stalemate" */
  detail: string;
}

const isResult = (value: string): value is Result =>
  (Object.values(Result) as string[]).includes(value);
const isTermination = (value: string): value is Termination =>
  (Object.values(Termination) as string[]).includes(value);

/** What to tell the player when the server sends game_over: the Result and why (Termination). */
export function gameOverSummary(
  result: string,
  termination: string,
  color: ColorCode | null
): GameOverSummary {
  if (!isResult(result) || !isTermination(termination))
    return {
      outcome: "over",
      headline: "Game over",
      detail: `${result} (${termination})`,
    };

  const detail = describeTermination(
    { result, termination },
    { white: "White", black: "Black" }
  );
  if (result === Result.Draw)
    return { outcome: "draw", headline: "Draw", detail };
  if (color === null) return { outcome: "over", headline: "Game over", detail };

  const winner: ColorCode = result === Result.WhiteWins ? "w" : "b";
  return winner === color
    ? { outcome: "won", headline: "You won", detail }
    : { outcome: "lost", headline: "You lost", detail };
}
