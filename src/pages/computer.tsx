import { BRAND_NAME } from "@/constants";
import { PageTitle } from "@/components/pageTitle";
import Board from "@/sections/play/board";
import GameInProgress from "@/sections/play/gameInProgress";
import GameRecap from "@/sections/play/gameRecap";
import GameSettingsButton from "@/sections/play/gameSettings/gameSettingsButton";
import { isGameInProgressAtom } from "@/sections/play/states";
import { Box, Grid2 as Grid, Typography } from "@mui/material";
import { useAtomValue } from "jotai";

export default function Play() {
  const isGameInProgress = useAtomValue(isGameInProgressAtom);

  return (
    <Grid container gap={4} justifyContent="space-evenly" alignItems="start">
      <PageTitle title={`${BRAND_NAME} Play vs Stockfish`} />

      <Board />

      <Grid
        container
        marginTop={{ xs: 0, md: "2.5em" }}
        justifyContent="center"
        alignItems="center"
        size={{
          xs: 12,
          md: "grow",
        }}
        sx={{
          backgroundColor: "background.paper",
          borderColor: "divider",
          borderWidth: 1,
          borderStyle: "solid",
          borderRadius: 3,
        }}
        padding={3}
        rowGap={3}
        style={{
          maxWidth: "400px",
        }}
      >
        {!isGameInProgress && (
          <Box sx={{ textAlign: "center" }}>
            <Typography variant="h1" sx={{ mb: 1 }}>
              Play the computer
            </Typography>
            <Typography color="text.secondary">
              Set the engine&apos;s strength, then start a game.
            </Typography>
          </Box>
        )}
        <GameInProgress />
        {!isGameInProgress && <GameSettingsButton />}
        <GameRecap />
      </Grid>
    </Grid>
  );
}
