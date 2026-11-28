import { Grid2 as Grid, Typography } from "@mui/material";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useAtomValue } from "jotai";
import { gameAtom } from "../states";
import { gameInfo } from "@/lib/gameInfo";

export default function GamePanel() {
  const { gameFromUrl } = useGameDatabase();
  const game = useAtomValue(gameAtom);
  const gameHeaders = game.getHeaders();

  const hasGameInfo =
    gameFromUrl !== undefined ||
    (!!gameHeaders.White && gameHeaders.White !== "?");

  if (!hasGameInfo) return null;

  const info = gameInfo({
    site: gameFromUrl?.site || gameHeaders.Site,
    date: gameFromUrl?.date || gameHeaders.Date,
    result: gameFromUrl?.result || gameHeaders.Result,
    termination: gameFromUrl?.termination || gameHeaders.Termination,
  });
  const cells: [string, string][] = [
    ["Site", info.site],
    ["Date", info.date],
    ["Result", info.result],
    ...(info.termination
      ? [["Termination", info.termination] as [string, string]]
      : []),
  ];

  return (
    <Grid
      container
      justifyContent="space-evenly"
      alignItems="center"
      rowGap={1}
      columnGap={3}
      size={11}
    >
      {cells.map(([label, value]) => (
        <Grid
          key={label}
          container
          justifyContent="center"
          alignItems="center"
          size={{ xs: 12, sm: "grow" }}
        >
          <Typography fontSize="0.9rem" textAlign="center">
            {label}: {value}
          </Typography>
        </Grid>
      ))}
    </Grid>
  );
}
