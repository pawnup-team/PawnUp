import type { ConnectionStatus } from "@/lib/live/connection";
import { Alert } from "@mui/material";

const NOTES: Partial<Record<ConnectionStatus, string>> = {
  idle: "Connecting to the server…",
  connecting: "Connecting to the server…",
  waking:
    "Waking the server. The free host sleeps when idle and can take up to a minute to start. You can choose a Time Control as soon as it answers.",
  reconnecting: "Connection lost. Reconnecting…",
  offline: "You are offline. We will reconnect when the network is back.",
};

/** A calm line instead of errors while the connection to the server is not ready. */
export default function ConnectionNote({
  status,
}: {
  status: ConnectionStatus;
}) {
  const note = NOTES[status];
  if (!note) return null;
  return (
    <Alert severity="info" variant="outlined" role="status">
      {note}
    </Alert>
  );
}
