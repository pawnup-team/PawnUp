import type { Participant, TokenResponse } from "./api";

export interface Session {
  token: string;
  participant: Participant;
}

export const SESSION_KEY = "pawnup.session";

// localStorage can throw or be missing (private windows, blocked site data), so every
// access is wrapped and the app simply behaves as signed out.
export const loadSession = (
  storage: Pick<Storage, "getItem"> | undefined = safeLocalStorage()
): Session | null => {
  try {
    const raw = storage?.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.token === "string" && parsed?.participant?.id
      ? (parsed as Session)
      : null;
  } catch {
    return null;
  }
};

export const saveSession = (
  response: TokenResponse,
  storage: Pick<Storage, "setItem"> | undefined = safeLocalStorage()
): Session => {
  const session = {
    token: response.access_token,
    participant: response.participant,
  };
  try {
    storage?.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // keep the session in memory only
  }
  return session;
};

export const clearSession = (
  storage: Pick<Storage, "removeItem"> | undefined = safeLocalStorage()
): void => {
  try {
    storage?.removeItem(SESSION_KEY);
  } catch {
    // nothing to clear
  }
};

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
