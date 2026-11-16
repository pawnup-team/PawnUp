import { atom, useAtom } from "jotai";
import { useCallback, useEffect } from "react";
import { ApiError, fetchMe, TokenResponse } from "@/lib/api";
import { clearSession, loadSession, saveSession, Session } from "@/lib/session";

// undefined = not read from storage yet, null = signed out
const sessionAtom = atom<Session | null | undefined>(undefined);

export function useSession() {
  const [session, setSession] = useAtom(sessionAtom);

  useEffect(() => {
    if (session !== undefined) return;
    const stored = loadSession();
    setSession(stored);
    // drop a stored token the server no longer accepts (expired, tampered)
    if (stored)
      fetchMe(stored.token).catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          clearSession();
          setSession(null);
        }
      });
  }, [session, setSession]);

  const signIn = useCallback(
    (response: TokenResponse) => setSession(saveSession(response)),
    [setSession]
  );
  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, [setSession]);

  return {
    session: session ?? null,
    ready: session !== undefined,
    signIn,
    signOut,
  };
}
