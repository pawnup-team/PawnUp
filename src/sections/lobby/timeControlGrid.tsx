import {
  describeTimeControl,
  lobbyGroups,
  type LobbyTimeControl,
} from "@/lib/timeControls";
import { formatRating } from "@/lib/ratings";
import { Box, ButtonBase, Typography } from "@mui/material";

interface Props {
  selected: LobbyTimeControl | null;
  disabled: boolean;
  onChoose: (timeControl: LobbyTimeControl) => void;
  /** the signed-in user's Rating in each Rating Category they have played; Guests pass none */
  ratings?: Partial<Record<string, { rating: number; provisional: boolean }>>;
}

/** The Time Control List, grouped by Rating Category. Tiles are big enough for a thumb. */
export default function TimeControlGrid({
  selected,
  disabled,
  onChoose,
  ratings = {},
}: Props) {
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      {lobbyGroups().map(({ category, label, timeControls }) => (
        <Box
          key={category}
          component="section"
          aria-labelledby={`tc-${category}`}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 2,
              mb: 1.5,
            }}
          >
            <Typography id={`tc-${category}`} variant="h3" component="h2">
              {label}
            </Typography>
            {ratings[category] && (
              <Typography
                className="tabular"
                variant="body2"
                color="text.secondary"
              >
                Your rating{" "}
                <Box component="strong" sx={{ color: "text.primary" }}>
                  {formatRating(
                    ratings[category].rating,
                    ratings[category].provisional
                  )}
                </Box>
              </Typography>
            )}
          </Box>
          <Box
            sx={{
              display: "grid",
              gap: 1.5,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(3, minmax(0, 1fr))",
              },
            }}
          >
            {timeControls.map((tc) => (
              <ButtonBase
                key={tc}
                disabled={disabled}
                onClick={() => onChoose(tc)}
                aria-pressed={selected === tc}
                aria-label={`${tc}, ${describeTimeControl(tc)}`}
                sx={(theme) => ({
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  justifyContent: "center",
                  gap: 0.25,
                  minHeight: 76,
                  px: 2,
                  py: 1.5,
                  textAlign: "left",
                  borderRadius: `${theme.shape.borderRadius * 1.5}px`,
                  border: 1,
                  borderColor: selected === tc ? "primary.main" : "divider",
                  backgroundColor:
                    selected === tc ? "secondary.main" : "background.paper",
                  transition:
                    "border-color 150ms ease-out, background-color 150ms ease-out",
                  "&:hover:not(.Mui-disabled)": {
                    borderColor: "text.secondary",
                  },
                  "&.Mui-disabled": { opacity: selected === tc ? 1 : 0.5 },
                })}
              >
                <Typography
                  component="span"
                  className="tabular"
                  sx={{
                    fontFamily: "Archivo Variable, system-ui, sans-serif",
                    fontWeight: 800,
                    fontSize: "1.5rem",
                    lineHeight: 1.1,
                  }}
                >
                  {tc}
                </Typography>
                <Typography
                  component="span"
                  variant="body2"
                  color="text.secondary"
                >
                  {describeTimeControl(tc)}
                </Typography>
              </ButtonBase>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
