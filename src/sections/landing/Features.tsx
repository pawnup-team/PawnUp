import { AppIcon, type IconName } from "@/components/icons";
import { Box, Typography } from "@mui/material";

// Only things that exist today. No ratings, leaderboards, tournaments or puzzles here.
const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "clock",
    title: "Live games, fair clocks",
    text: "The server keeps the clocks. Lose your connection and rejoin within a minute.",
  },
  {
    icon: "analysis",
    title: "Stockfish analysis",
    text: "Accuracy and move classifications, from Splendid to Blunder, in your browser.",
  },
  {
    icon: "computer",
    title: "Play the computer",
    text: "An engine opponent whose strength you set.",
  },
  {
    icon: "upload",
    title: "Import any game",
    text: "Paste a PGN, or load your games from Lichess and Chess.com.",
  },
  {
    icon: "guest",
    title: "No account needed",
    text: "Play as a Guest straight away. Register whenever you like.",
  },
];

export default function Features() {
  return (
    <Box
      component="section"
      aria-labelledby="features-heading"
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: "minmax(0, 5fr) minmax(0, 7fr)",
        },
        columnGap: 8,
        rowGap: 3,
        py: { xs: 6, md: 10 },
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Typography
        id="features-heading"
        variant="h2"
        sx={{
          fontSize: { xs: "1.75rem", md: "2.25rem" },
          fontStretch: "108%",
          alignSelf: "start",
          position: { md: "sticky" },
          top: { md: 96 },
        }}
      >
        Built for playing, then learning.
      </Typography>

      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {FEATURES.map(({ icon, title, text }, i) => (
          <Box
            component="li"
            key={title}
            sx={{
              display: "grid",
              gridTemplateColumns: "32px minmax(0, 1fr)",
              columnGap: 2,
              py: 2.5,
              borderTop: i === 0 ? 0 : 1,
              borderColor: "divider",
            }}
          >
            <Box sx={{ color: "primary.main", pt: 0.25 }}>
              <AppIcon name={icon} aria-hidden />
            </Box>
            <Box>
              <Typography variant="h3" component="h3">
                {title}
              </Typography>
              <Typography
                color="text.secondary"
                sx={{ mt: 0.5, maxWidth: "52ch" }}
              >
                {text}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
