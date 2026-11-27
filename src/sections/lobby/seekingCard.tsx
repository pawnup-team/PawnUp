import { formatClock } from "@/lib/live/clock";
import {
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

interface Props {
  timeControl: string;
  rated: boolean;
  /** seconds this Seek has waited in the queue */
  elapsedSeconds: number;
  /** the connection dropped while seeking; the Seek is sent again when it is back */
  reconnecting: boolean;
  onCancel: () => void;
}

/** The "seeking" state: this Seek is waiting in the server's queue for an opponent. */
export default function SeekingCard({
  timeControl,
  rated,
  elapsedSeconds,
  reconnecting,
  onCancel,
}: Props) {
  return (
    <Paper
      variant="outlined"
      role="status"
      aria-live="polite"
      sx={{ p: 2.5, borderColor: "primary.main", borderRadius: 3 }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={2}
        alignItems={{ xs: "stretch", sm: "center" }}
      >
        <Stack
          direction="row"
          gap={2}
          alignItems="center"
          sx={{ flex: 1, minWidth: 0 }}
        >
          <CircularProgress
            size={28}
            thickness={5}
            aria-hidden
            sx={{ flex: "none" }}
          />
          <Stack sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1">
              Seeking a {timeControl} {rated ? "rated" : "casual"} game
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {reconnecting
                ? "Connection lost. Reconnecting, then seeking again."
                : "Waiting for an opponent with the same Time Control."}{" "}
              <span className="tabular">
                {formatClock(elapsedSeconds * 1000).replace(/\.\d$/, "")}
              </span>
            </Typography>
          </Stack>
        </Stack>
        <Button variant="outlined" onClick={onCancel}>
          Cancel
        </Button>
      </Stack>
    </Paper>
  );
}
