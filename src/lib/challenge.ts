/**
 * The pure parts of a Challenge link (an "invite link" in UI copy): building it, where to go back
 * to after signing in, and which screen /challenge shows.
 */

/** The link a creator shares: `${origin}/challenge?id=...`. */
export const challengeLink = (origin: string, challengeId: string): string =>
  `${origin}/challenge?id=${encodeURIComponent(challengeId)}`;

/**
 * A `next` query value we may navigate to after signing in: only a path on this site. Anything
 * else (another site, `//evil.example`, `javascript:`) is dropped, so the login page cannot be
 * used as an open redirect.
 */
export const safeNext = (raw: unknown): string | null =>
  typeof raw === "string" &&
  raw.startsWith("/") &&
  !raw.startsWith("//") &&
  !raw.includes("\\")
    ? raw
    : null;

export interface ChallengeInfo {
  challengeId: string;
  creator: string;
  timeControl: string;
  rated: boolean;
  status: "open" | "taken" | "expired" | "cancelled";
}

export type ChallengeScreen =
  | "loading"
  | "not_found"
  | "unavailable" // expired or cancelled
  | "taken"
  | "own" // the viewer created it: share it instead
  | "sign_in" // signed out: log in, or play as a Guest if it is casual
  | "needs_account" // a rated Challenge and the viewer is a Guest
  | "accept";

export interface ChallengeScreenInput {
  info: ChallengeInfo | null | "not_found";
  signedIn: boolean;
  isGuest: boolean;
  /** this browser created the Challenge (it remembers the ids it was sent) */
  createdHere: boolean;
}

/** Which screen /challenge shows, from what the server and the session say. */
export function challengeScreen({
  info,
  signedIn,
  isGuest,
  createdHere,
}: ChallengeScreenInput): ChallengeScreen {
  if (info === null) return "loading";
  if (info === "not_found") return "not_found";
  if (info.status === "taken") return "taken";
  if (info.status !== "open") return "unavailable";
  if (createdHere) return "own";
  if (!signedIn) return "sign_in";
  if (info.rated && isGuest) return "needs_account";
  return "accept";
}

/** "ana invites you to a 5+3 Rated game" */
export const inviteHeadline = (info: ChallengeInfo): string =>
  `${info.creator} invites you to a ${info.timeControl} ${info.rated ? "Rated" : "Casual"} game`;

/** What to say when the server refuses an accept (WebSocket error codes). */
export const challengeErrorMessage = (code: string, fallback: string): string =>
  ({
    unknown_challenge: "This invite is no longer available.",
    challenge_expired: "This invite has expired.",
    cannot_accept_own_challenge:
      "This is your own invite. Share the link with a friend.",
    guests_cannot_play_rated:
      "A rated game needs an account. Log in or register to accept it.",
    already_in_game: "You are already in a game. Finish it first.",
    bad_time_control: "That Time Control isn't offered.",
  })[code] ?? fallback;

export const CHALLENGE_ERROR_CODES = [
  "unknown_challenge",
  "challenge_expired",
  "cannot_accept_own_challenge",
  "guests_cannot_play_rated",
  "already_in_game",
  "bad_time_control",
];

const CREATED_KEY = "pawnup.createdChallenges";

/** Remember the Challenges this browser created, so opening your own link says so. */
export function rememberCreated(challengeId: string, storage = safeStorage()) {
  try {
    const ids = recentCreated(storage).filter((id) => id !== challengeId);
    storage?.setItem(
      CREATED_KEY,
      JSON.stringify([challengeId, ...ids].slice(0, 20))
    );
  } catch {
    // a nicety: without storage, the server still refuses your own invite
  }
}

export function recentCreated(
  storage: Pick<Storage, "getItem"> | undefined = safeStorage()
): string[] {
  try {
    const parsed = JSON.parse(storage?.getItem(CREATED_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
