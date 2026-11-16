import { Button, Chip, Stack, Typography, alpha } from "@mui/material";
import { useAtom, useAtomValue } from "jotai";
import { useEffect } from "react";
import { gameAtom, isGameInProgressAtom, playerColorAtom } from "./states";
import UndoMoveButton from "./undoMoveButton";

/** The side panel while a game against the engine is under way: status, Undo, Resign. */
export default function GameInProgress() {
  const game = useAtomValue(gameAtom);
  const playerColor = useAtomValue(playerColorAtom);
  const [isGameInProgress, setIsGameInProgress] = useAtom(isGameInProgressAtom);

  useEffect(() => {
    if (game.isGameOver()) setIsGameInProgress(false);
  }, [game, setIsGameInProgress]);

  if (!isGameInProgress) return null;

  const isPlayersMove = game.turn() === playerColor;

  return (
    <Stack gap={3} sx={{ width: "100%" }}>
      <Stack gap={1.5} alignItems="center" role="status" aria-live="polite">
        <Typography variant="h2" component="p">
          Game in progress
        </Typography>
        <Chip
          label={isPlayersMove ? "Your move" : "Engine is thinking"}
          color={isPlayersMove ? "primary" : "default"}
          variant={isPlayersMove ? "filled" : "outlined"}
        />
      </Stack>

      <Stack gap={1.5}>
        <UndoMoveButton />
        <Button
          variant="outlined"
          fullWidth
          onClick={() => setIsGameInProgress(false)}
          // the theme makes outlined buttons neutral; Resign is the destructive one
          sx={(theme) => ({
            color: "error.main",
            borderColor: "error.main",
            "&:hover": {
              borderColor: "error.main",
              backgroundColor: alpha(theme.palette.error.main, 0.1),
            },
          })}
        >
          Resign
        </Button>
      </Stack>
    </Stack>
  );
}
