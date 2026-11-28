import {
  CHALLENGE_ERROR_CODES,
  challengeErrorMessage,
  challengeLink,
  rememberCreated,
} from "@/lib/challenge";
import type { LiveConnection } from "@/lib/live/connection";
import { shareOrCopy } from "@/lib/share";
import {
  describeTimeControl,
  LOBBY_TIME_CONTROLS,
  type LobbyTimeControl,
} from "@/lib/timeControls";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

type Card =
  | { state: "idle"; note?: string }
  | { state: "creating" }
  | { state: "ready"; challengeId: string; link: string; copied?: boolean };

interface Props {
  connection: LiveConnection;
  connected: boolean;
  isGuest: boolean;
  /** a Seek is waiting: the card stays usable (creating a Challenge cancels the Seek) */
  disabled?: boolean;
}

const CLOSED_NOTES: Record<string, string> = {
  expired: "Your invite link expired after 30 minutes. Create a new one.",
  game_started: "Your invite link closed because you started another game.",
};

/**
 * "Play a friend": create a Challenge and share its link. The Challenge stays open while this
 * page keeps its connection; game_start (handled by the Lobby) takes both players to /game.
 */
export default function PlayAFriend({
  connection,
  connected,
  isGuest,
  disabled,
}: Props) {
  const [timeControl, setTimeControl] = useState<LobbyTimeControl>("5+3");
  const [rated, setRated] = useState(false);
  const [card, setCard] = useState<Card>({ state: "idle" });
  const [error, setError] = useState<string | null>(null);
  const creating = useRef(false); // an error now answers our create_challenge

  useEffect(
    () =>
      connection.subscribe((message) => {
        if (message.type === "challenge_created") {
          creating.current = false;
          rememberCreated(message.challengeId);
          setCard({
            state: "ready",
            challengeId: message.challengeId,
            link: challengeLink(window.location.origin, message.challengeId),
          });
        } else if (message.type === "challenge_cancelled") {
          setCard((current) =>
            current.state === "ready" &&
            current.challengeId === message.challengeId
              ? { state: "idle", note: CLOSED_NOTES[message.reason] }
              : current
          );
        } else if (
          message.type === "error" &&
          creating.current &&
          CHALLENGE_ERROR_CODES.includes(message.code)
        ) {
          creating.current = false;
          setError(challengeErrorMessage(message.code, message.message));
          setCard({ state: "idle" });
        }
      }),
    [connection]
  );

  // the server closes an open Challenge when its creator's last connection drops
  useEffect(() => {
    if (!connected)
      setCard((current) =>
        current.state === "ready"
          ? {
              state: "idle",
              note: "The connection dropped, so your invite link closed. Create a new one.",
            }
          : current
      );
  }, [connected]);

  const create = () => {
    setError(null);
    if (
      !connection.send({
        type: "create_challenge",
        timeControl,
        rated: rated && !isGuest,
      })
    ) {
      setError("Not connected yet. Try again in a moment.");
      return;
    }
    creating.current = true;
    setCard({ state: "creating" });
  };

  const cancel = () => {
    connection.send({ type: "cancel_challenge" });
    setCard({ state: "idle" });
  };

  const share = async (link: string, sheet: boolean) => {
    const outcome = sheet
      ? await shareOrCopy(link, "Play chess with me on PawnUp")
      : await shareOrCopy(link, "", {
          clipboard: navigator.clipboard,
        });
    if (outcome === "copied")
      setCard((current) =>
        current.state === "ready" ? { ...current, copied: true } : current
      );
    if (outcome === "failed" && !sheet)
      setError("Could not copy. Select the link and copy it yourself.");
  };

  return (
    <Paper
      component="section"
      aria-labelledby="play-a-friend"
      variant="outlined"
      sx={{ p: 2.5, borderRadius: 3 }}
    >
      <Typography id="play-a-friend" variant="h3" component="h2">
        Play a friend
      </Typography>

      {card.state === "ready" ? (
        <Stack gap={1.5} sx={{ mt: 1.5 }}>
          <Typography color="text.secondary">
            Send this link to your friend. The game starts when they open it and
            accept.
          </Typography>
          <TextField
            value={card.link}
            label="Invite link"
            size="small"
            fullWidth
            slotProps={{ htmlInput: { readOnly: true } }}
            onFocus={(e) => e.target.select()}
          />
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button variant="contained" onClick={() => share(card.link, false)}>
              {card.copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="outlined" onClick={() => share(card.link, true)}>
              Share
            </Button>
            <Button variant="text" onClick={cancel} sx={{ ml: "auto" }}>
              Cancel
            </Button>
          </Stack>
          <Typography role="status" sx={{ fontWeight: 600 }}>
            Waiting for your friend… keep this page open.
          </Typography>
        </Stack>
      ) : (
        <Box sx={{ mt: 1.5 }}>
          {card.state === "idle" && card.note && (
            <Alert severity="info" variant="outlined" sx={{ mb: 1.5 }}>
              {card.note}
            </Alert>
          )}
          {error && (
            <Alert
              severity="error"
              onClose={() => setError(null)}
              sx={{ mb: 1.5 }}
            >
              {error}
            </Alert>
          )}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            gap={1.5}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <TextField
              select
              size="small"
              label="Time Control"
              value={timeControl}
              onChange={(e) =>
                setTimeControl(e.target.value as LobbyTimeControl)
              }
              sx={{ minWidth: 180 }}
            >
              {LOBBY_TIME_CONTROLS.map((tc) => (
                <MenuItem key={tc} value={tc}>
                  {tc} · {describeTimeControl(tc)}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={
                <Switch
                  checked={rated && !isGuest}
                  onChange={(e) => setRated(e.target.checked)}
                  disabled={isGuest}
                />
              }
              label="Rated"
              aria-describedby="play-a-friend-note"
            />
            <Button
              variant="contained"
              onClick={create}
              disabled={!connected || disabled || card.state === "creating"}
              sx={{ ml: { sm: "auto" } }}
            >
              Create invite link
            </Button>
          </Stack>
          <Typography
            id="play-a-friend-note"
            variant="body2"
            color="text.secondary"
            sx={{ mt: 1 }}
          >
            {isGuest
              ? "Rated games need an account. As a Guest you invite friends to casual games."
              : "Anyone with the link can accept. Matchmaking's rating range does not apply."}
          </Typography>
        </Box>
      )}
    </Paper>
  );
}
