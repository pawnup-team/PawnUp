/**
 * The header line of the Analysis panel: where and when a Game was played, its Result (the score,
 * "1-0") and its Termination (the reason, "Black won on time"), kept apart as in R4.
 */
export interface GameInfoInput {
  site?: string;
  date?: string;
  result?: string;
  termination?: string;
}

export interface GameInfo {
  site: string;
  date: string;
  result: string;
  termination: string | null;
}

const known = (value: string | undefined): value is string =>
  !!value && value.trim() !== "" && !/^\?+$/.test(value.trim());

/** A PGN date with any unknown part ("????.??.??", "2026.??.??") reads "Unknown". */
const dateOf = (date: string | undefined): string =>
  known(date) && !date.includes("?") ? date : "Unknown";

export const gameInfo = ({
  site,
  date,
  result,
  termination,
}: GameInfoInput): GameInfo => ({
  site: known(site) ? site : "Unknown",
  date: dateOf(date),
  result: known(result) && result !== "*" ? result : "Unknown",
  termination: known(termination) ? termination : null,
});
