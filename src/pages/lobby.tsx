import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { useSession } from "@/hooks/useSession";
import type { LobbyTimeControl } from "@/lib/timeControls";
import SeekingCard from "@/sections/lobby/seekingCard";
import TimeControlGrid from "@/sections/lobby/timeControlGrid";
import {
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useState } from "react";

/**
 * The Lobby: where a user creates a Seek. Layout only; the Seek itself is wired to the
 * WebSocket in Session 5b. Clicking a Time Control shows the seeking state as a preview.
 */
export default function Lobby() {
  const { session, ready } = useSession();
  const [rated, setRated] = useState(false);
  const [seeking, setSeeking] = useState<LobbyTimeControl | null>(null);

  if (!ready) return null;

  const isGuest = session?.participant.is_guest ?? false;
  const effectiveRated = rated && !isGuest;

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", py: { xs: 1, sm: 3 } }}>
      <PageTitle title={`${BRAND_NAME} Lobby`} />

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        gap={2}
        sx={{ mb: 3 }}
      >
        <Typography variant="h1">Lobby</Typography>
        {session && (
          <Chip
            variant="outlined"
            label={
              isGuest
                ? "Playing as Guest"
                : `Signed in as ${session.participant.username}`
            }
          />
        )}
      </Stack>

      {!session ? (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            Sign in to play online
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2.5 }}>
            Log in, register, or continue as a Guest. Guests play casual games.
          </Typography>
          <Button
            component={NextLink}
            href="/login"
            variant="contained"
            size="large"
          >
            Log in or play as Guest
          </Button>
        </Paper>
      ) : (
        <Stack gap={3}>
          <Box>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={effectiveRated ? "rated" : "casual"}
              onChange={(_, value: "rated" | "casual" | null) =>
                value && setRated(value === "rated")
              }
              disabled={seeking !== null}
              aria-label="Game type"
              sx={{ maxWidth: 360 }}
            >
              <ToggleButton value="casual">Casual</ToggleButton>
              <ToggleButton
                value="rated"
                disabled={isGuest}
                aria-describedby="rated-note"
              >
                Rated
              </ToggleButton>
            </ToggleButtonGroup>
            <Typography
              id="rated-note"
              variant="body2"
              color="text.secondary"
              sx={{ mt: 1 }}
            >
              {isGuest
                ? "Rated games need an account. As a Guest you play casual games."
                : effectiveRated
                  ? "Rated games change both players' ratings."
                  : "Casual games never change a rating."}
            </Typography>
          </Box>

          {seeking && (
            <SeekingCard
              timeControl={seeking}
              rated={effectiveRated}
              onCancel={() => setSeeking(null)}
            />
          )}

          <TimeControlGrid
            selected={seeking}
            disabled={seeking !== null}
            onChoose={setSeeking}
          />
        </Stack>
      )}
    </Box>
  );
}
