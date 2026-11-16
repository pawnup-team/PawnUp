import { PageTitle } from "@/components/pageTitle";
import { AppIcon } from "@/components/icons";
import { BRAND_NAME } from "@/constants";
import { useRedirect } from "@/hooks/useRedirect";
import { useSession } from "@/hooks/useSession";
import Features from "@/sections/landing/Features";
import HeroBoard from "@/sections/landing/HeroBoard";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";

/**
 * The landing page for logged-out visitors. Two kinds of visitor never see it:
 *  - old analysis links (/?gameId=, /?lichessGameId=) forward to /analysis;
 *  - anyone with a session (User or Guest) goes straight to the Lobby.
 * pages/_document.tsx does both before first paint; the hooks below are the fallback.
 */
export default function Landing() {
  const router = useRouter();
  const { session, ready } = useSession();

  const isOldAnalysisLink =
    "gameId" in router.query || "lichessGameId" in router.query;
  useRedirect("/analysis", isOldAnalysisLink);
  useRedirect("/lobby", ready && !!session && !isOldAnalysisLink);

  if (isOldAnalysisLink || (ready && session)) return null;

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto" }}>
      <PageTitle
        title={`${BRAND_NAME}: play chess online, analyze with Stockfish`}
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "minmax(0, 1.05fr) minmax(0, 1fr)",
          },
          alignItems: "center",
          columnGap: 8,
          rowGap: 5,
          py: { xs: 1, md: 6 },
        }}
      >
        <Box>
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: "2.75rem", sm: "3.5rem", lg: "4.5rem" },
              lineHeight: 1.02,
              letterSpacing: "-0.03em",
              fontStretch: "110%",
              textWrap: "balance",
              overflowWrap: "break-word",
            }}
          >
            Turn Blunders Into Wins
          </Typography>
          <Typography
            sx={{
              mt: 2.5,
              fontSize: { xs: "1.125rem", sm: "1.25rem" },
              color: "text.secondary",
              maxWidth: "34ch",
            }}
          >
            Play live games, then learn from every move with Stockfish analysis.
          </Typography>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            gap={1.5}
            sx={{ mt: 4 }}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Button
              component={NextLink}
              href="/login"
              variant="contained"
              size="large"
              endIcon={<AppIcon name="arrowRight" />}
            >
              Play online
            </Button>
            <Button
              component={NextLink}
              href="/computer"
              variant="outlined"
              size="large"
            >
              Play the computer
            </Button>
            <Button component={NextLink} href="/analysis" size="large">
              Analyze a game
            </Button>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            No account needed: play as a Guest.
          </Typography>
        </Box>

        <HeroBoard />
      </Box>

      <Features />

      <Paper
        variant="outlined"
        sx={{
          mb: 4,
          p: { xs: 3, md: 5 },
          borderRadius: 4,
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 3,
          bgcolor: "secondary.main",
        }}
      >
        <Typography
          variant="h2"
          sx={{ fontSize: { xs: "1.5rem", md: "2rem" }, fontStretch: "108%" }}
        >
          Make your first move.
        </Typography>
        <Button
          component={NextLink}
          href="/login"
          variant="contained"
          size="large"
          endIcon={<AppIcon name="arrowRight" />}
        >
          Play online
        </Button>
      </Paper>
    </Box>
  );
}
