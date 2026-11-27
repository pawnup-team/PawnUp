import { ConnectionStatus, getLiveConnection } from "@/lib/live/connection";
import { useRouter } from "next/router";
import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "./useSession";

/**
 * The app's one WebSocket, started as soon as someone is signed in (User or Guest). A refused
 * token (close 4401) signs the person out and sends them to /login.
 */
export function useLiveConnection() {
  const connection = getLiveConnection();
  const router = useRouter();
  const { session, ready, signOut } = useSession();

  const status: ConnectionStatus = useSyncExternalStore(
    connection.subscribeStatus,
    connection.getStatus,
    () => "idle"
  );

  useEffect(() => {
    connection.setUnauthorisedHandler(() => {
      signOut();
      router.push("/login?reason=expired");
    });
    return () => connection.setUnauthorisedHandler(undefined);
  }, [connection, router, signOut]);

  useEffect(() => {
    if (ready && session) connection.start();
  }, [connection, ready, session]);

  return { connection, status, session, ready };
}
