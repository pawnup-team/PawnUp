import { useRouter } from "@/hooks/useRouter";
import { useEffect } from "react";

/**
 * Static export has no server redirects, so old and moved URLs forward on the client.
 * Waits for the router to know the query string and keeps it (so ?gameId=... survives).
 */
export function useRedirect(to: string, when = true): void {
  const router = useRouter();
  useEffect(() => {
    if (!router.isReady || !when) return;
    router.replace({ pathname: to, query: router.query });
  }, [router, to, when]);
}
