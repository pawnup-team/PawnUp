import type { ChallengeInfo } from "./challenge";
import type { GameState } from "@/types/live";
import { clearSession } from "./session";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface Participant {
  id: string;
  is_guest: boolean;
  username: string | null;
}

export interface TokenResponse {
  access_token: string;
  participant: Participant;
}

export class ApiError extends Error {
  constructor(
    public status: number, // 0 = the server could not be reached
    message: string
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  token?: string | null;
  /** how to read a successful reply (default: JSON) */
  parse?: "json" | "text";
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

// FastAPI sends {detail: "text"} or, for validation errors, {detail: [{msg}, ...]}.
const messageFrom = (data: unknown, fallback: string): string => {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string")
    return detail[0].msg;
  return fallback;
};

let unauthorisedHandler: (() => void) | undefined;

/**
 * What to do when the server says our token is no good (a 401 on a request that sent one):
 * the app signs out and goes to /login. Registered once, near the top of the app.
 */
export const setUnauthorisedHandler = (handler: (() => void) | undefined) => {
  unauthorisedHandler = handler;
};

export async function apiRequest<T>(
  path: string,
  {
    method = "GET",
    body,
    token,
    parse = "json",
    baseUrl = API_URL,
    fetchImpl = fetch,
  }: RequestOptions = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Try again in a moment.");
  }

  const raw = await response.text().catch(() => "");
  const asJson = (): unknown => {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };
  if (!response.ok) {
    // A 401 on a request that carried a token means the session is no good. (A 401 on a login
    // attempt carries no token: it just means a wrong password, and must not sign anyone out.)
    if (response.status === 401 && token) {
      clearSession();
      unauthorisedHandler?.();
    }
    throw new ApiError(
      response.status,
      messageFrom(asJson(), `Request failed (${response.status})`)
    );
  }
  return (parse === "text" ? raw : asJson()) as T;
}

export const register = (username: string, password: string) =>
  apiRequest<TokenResponse>("/auth/register", {
    method: "POST",
    body: { username, password },
  });

export const login = (username: string, password: string) =>
  apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: { username, password },
  });

export const playAsGuest = () =>
  apiRequest<TokenResponse>("/auth/guest", { method: "POST" });

export const fetchMe = (token: string) =>
  apiRequest<Participant>("/auth/me", { token });

/** A game as the server describes it (public), the same shape as the socket's game_state. */
export const fetchGameState = (gameId: string) =>
  apiRequest<GameState>(`/games/${encodeURIComponent(gameId)}`);

/** The PGN of a live or finished game (public). */
export const fetchGamePgn = (gameId: string) =>
  apiRequest<string>(`/games/${encodeURIComponent(gameId)}/pgn`, {
    parse: "text",
  });

export interface LeaderboardRow {
  rank: number;
  username: string;
  rating: number;
  provisional: boolean;
  gamesCount: number;
}

/** The top 50 registered users in a Rating Category (public). */
export const fetchLeaderboard = (category: string) =>
  apiRequest<{ category: string; entries: LeaderboardRow[] }>(
    `/leaderboard?category=${encodeURIComponent(category)}`
  );

export interface ProfileRating {
  category: string;
  rating: number;
  provisional: boolean;
  gamesCount: number;
}

export interface ProfileGame {
  gameId: string;
  opponent: string;
  opponentIsGuest: boolean;
  /** the profile user's color */
  color: "w" | "b";
  timeControl: string;
  rated: boolean;
  result: string;
  termination: string;
  ratingBefore: number | null;
  ratingAfter: number | null;
  finishedAt: string | null;
}

export interface Profile {
  username: string;
  joinedAt: string;
  ratings: ProfileRating[];
  record: { wins: number; losses: number; draws: number };
  recentGames: ProfileGame[];
}

/** A registered user's public profile; a 404 ApiError for an unknown user or a Guest. */
export const fetchProfile = (username: string) =>
  apiRequest<Profile>(`/users/${encodeURIComponent(username)}`);

/** What a Challenge link shows (public); a 404 ApiError for an unknown link. */
export const fetchChallenge = (challengeId: string) =>
  apiRequest<ChallengeInfo>(`/challenges/${encodeURIComponent(challengeId)}`);

/** A registered User changes their own password. A wrong current password is a 403. */
export const changePassword = (
  token: string,
  currentPassword: string,
  newPassword: string
) =>
  apiRequest<null>("/auth/password", {
    method: "POST",
    body: { currentPassword, newPassword },
    token,
  });

export const pingHealth = (fetchImpl: typeof fetch = fetch): Promise<boolean> =>
  fetchImpl(`${API_URL}/health`)
    .then((r) => r.ok)
    .catch(() => false);
