import { formatClock } from "@/lib/live/clock";
import { sideColors } from "@/theme";
import { Avatar, Box, Link, Typography } from "@mui/material";
import NextLink from "next/link";

interface Props {
  name: string;
  /** "White" / "Black" */
  colorLabel: string;
  clockMs: number;
  /** this side's Clock is counting down right now */
  running: boolean;
  isYou?: boolean;
  /** the registered user's username, to link their name to their profile; null for a Guest */
  profile?: string | null;
}

/** One side of the game: who, which color, and their Clock. The Clock is drawn, never decided, here. */
export default function PlayerBar({
  name,
  colorLabel,
  clockMs,
  running,
  isYou,
  profile,
}: Props) {
  const low = clockMs < 10_000;
  const isWhite = colorLabel === "White";
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        minHeight: 56,
        py: 0.5,
      }}
    >
      <Avatar
        sx={{
          width: 36,
          height: 36,
          fontWeight: 700,
          bgcolor: isWhite ? sideColors.white : sideColors.black,
          color: isWhite ? sideColors.black : sideColors.white,
          border: 1,
          borderColor: "divider",
        }}
      >
        {name[0]?.toUpperCase()}
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="subtitle1" noWrap>
          {profile ? (
            <Link
              component={NextLink}
              href={`/profile?u=${encodeURIComponent(profile)}`}
              color="inherit"
              underline="hover"
            >
              {name}
            </Link>
          ) : (
            name
          )}
          {isYou ? " (you)" : ""}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {colorLabel}
        </Typography>
      </Box>
      <Box
        className="tabular"
        aria-label={`${colorLabel} clock`}
        sx={{
          fontFamily: "Archivo Variable, system-ui, sans-serif",
          fontWeight: 800,
          fontSize: "1.5rem",
          lineHeight: 1,
          px: 1.5,
          py: 1,
          minWidth: 96,
          textAlign: "center",
          borderRadius: 1.5,
          border: 1,
          borderColor: running ? "primary.main" : "divider",
          bgcolor: running ? "secondary.main" : "transparent",
          color: low && running ? "error.main" : "text.primary",
          opacity: running ? 1 : 0.75,
        }}
      >
        {formatClock(clockMs)}
      </Box>
    </Box>
  );
}
