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
  onCancel: () => void;
}

/**
 * The "seeking" state: shown while a Seek waits in the queue.
 * STATIC PREVIEW: nothing is sent to the server yet. The WebSocket `seek` / `cancel_seek`
 * messages are wired in Session 5b; until then the note below says so honestly.
 */
export default function SeekingCard({ timeControl, rated, onCancel }: Props) {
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
              Preview only: matchmaking connects in the next update.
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
