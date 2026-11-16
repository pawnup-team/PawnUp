import {
  describeTimeControl,
  lobbyGroups,
  type LobbyTimeControl,
} from "@/lib/timeControls";
import { Box, ButtonBase, Typography } from "@mui/material";

interface Props {
  selected: LobbyTimeControl | null;
  disabled: boolean;
  onChoose: (timeControl: LobbyTimeControl) => void;
}

/** The Time Control List, grouped by Rating Category. Tiles are big enough for a thumb. */
export default function TimeControlGrid({
  selected,
  disabled,
  onChoose,
}: Props) {
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      {lobbyGroups().map(({ category, label, timeControls }) => (
        <Box
          key={category}
          component="section"
          aria-labelledby={`tc-${category}`}
        >
          <Typography
            id={`tc-${category}`}
            variant="h3"
            component="h2"
            sx={{ mb: 1.5 }}
          >
            {label}
          </Typography>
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
