import { useEffect, useState } from "react";
import { pingHealth } from "@/lib/api";

const GRACE_MS = 2000;
const RETRY_MS = 3000;

/** False only once /health has gone unanswered for GRACE_MS, until it answers. */
export function useServerAwake(): boolean {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    const grace = setTimeout(() => setWaking(true), GRACE_MS);

    const check = async () => {
      if (await pingHealth()) {
        clearTimeout(grace);
        if (!stopped) setWaking(false);
        return;
      }
      if (!stopped) retry = setTimeout(check, RETRY_MS);
    };
    check();

    return () => {
      stopped = true;
      clearTimeout(grace);
      clearTimeout(retry);
    };
  }, []);

  return !waking;
}
