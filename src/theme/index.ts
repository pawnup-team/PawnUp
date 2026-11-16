import { createTheme, Shadows, Theme } from "@mui/material/styles";
import { fonts, Mode, palettes, radii, shadows } from "./tokens";

export {
  boardSchemes,
  DEFAULT_BOARD_SCHEME,
  palettes,
  sideColors,
} from "./tokens";
export type { BoardScheme, BoardSchemeId } from "./tokens";
export type { Mode } from "./tokens";

/** The one place the MUI theme is built. See tokens.ts for the values and their reasons. */
export function createAppTheme(mode: Mode): Theme {
  const p = palettes[mode];
  const depth = shadows[mode];
  const focusRing = `2px solid ${p.accentText}`;

  const elevations = Array<string>(25).fill(depth.overlay);
  elevations[0] = "none";
  elevations[1] = depth.raised;
  elevations[2] = depth.raised;

  return createTheme({
    palette: {
      mode,
      primary: {
        main: p.accent,
        dark: p.accentHover,
        contrastText: p.onAccent,
      },
      secondary: { main: p.subtle, contrastText: p.text },
      error: { main: p.error },
      warning: { main: p.warning },
      info: { main: p.info },
      success: { main: p.success },
      background: { default: p.bg, paper: p.paper },
      text: {
        primary: p.text,
        secondary: p.textSecondary,
        disabled: p.textDisabled,
      },
      divider: p.border,
    },
    shape: { borderRadius: radii.control },
    shadows: elevations as unknown as Shadows,
    typography: {
      fontFamily: fonts.body,
      fontSize: 15,
      h1: {
        fontFamily: fonts.display,
        fontWeight: 800,
        fontSize: "2rem",
        lineHeight: 1.15,
        letterSpacing: "-0.02em",
      },
      h2: {
        fontFamily: fonts.display,
        fontWeight: 750,
        fontSize: "1.5rem",
        lineHeight: 1.2,
        letterSpacing: "-0.015em",
      },
      h3: {
        fontFamily: fonts.display,
        fontWeight: 700,
        fontSize: "1.25rem",
        lineHeight: 1.25,
        letterSpacing: "-0.01em",
      },
      h4: {
        fontFamily: fonts.display,
        fontWeight: 700,
        fontSize: "1.125rem",
        lineHeight: 1.3,
      },
      h5: {
        fontFamily: fonts.display,
        fontWeight: 700,
        fontSize: "1rem",
        lineHeight: 1.35,
      },
      h6: {
        fontFamily: fonts.display,
        fontWeight: 700,
        fontSize: "1.25rem",
        lineHeight: 1.3,
        letterSpacing: "-0.01em",
      },
      subtitle1: { fontWeight: 600, fontSize: "1rem" },
      subtitle2: { fontWeight: 600, fontSize: "0.875rem" },
      body1: { fontSize: "1rem", lineHeight: 1.55 },
      body2: { fontSize: "0.9rem", lineHeight: 1.5 },
      button: { fontWeight: 650, textTransform: "none", letterSpacing: 0 },
      caption: { fontSize: "0.8rem", lineHeight: 1.4 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { colorScheme: mode, WebkitTextSizeAdjust: "100%" },
          body: {
            fontFeatureSettings: '"cv11", "ss01"',
            textRendering: "optimizeLegibility",
            overflowX: "clip",
          },
          "::selection": { backgroundColor: p.accent, color: p.onAccent },
          "*": {
            caretColor: p.accentText,
            scrollbarColor: `${p.border} transparent`,
          },
          "*:focus-visible": { outline: focusRing, outlineOffset: 2 },
          // ratings, clocks and evaluations must not jiggle as digits change
          ".tabular": { fontVariantNumeric: "tabular-nums" },
        },
      },
      MuiButtonBase: { defaultProps: { disableRipple: false } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            minHeight: 40,
            paddingInline: 16,
          },
          sizeSmall: { minHeight: 32, paddingInline: 12 },
          sizeLarge: {
            minHeight: 52,
            paddingInline: 28,
            fontSize: "1.0625rem",
          },
          outlined: {
            borderColor: p.border,
            color: p.text,
            "&:hover": {
              borderColor: p.textSecondary,
              backgroundColor: p.subtle,
            },
          },
          text: { "&:hover": { backgroundColor: p.subtle } },
        },
      },
      MuiIconButton: {
        styleOverrides: { root: { borderRadius: radii.control } },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none" },
          outlined: { borderColor: p.border },
        },
      },
      MuiCard: {
        defaultProps: { variant: "outlined" },
        styleOverrides: { root: { borderRadius: radii.panel } },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: "inherit" },
        styleOverrides: {
          root: {
            backgroundColor: p.paper,
            color: p.text,
            borderBottom: `1px solid ${p.border}`,
            backgroundImage: "none",
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: radii.panel,
            border: `1px solid ${p.border}`,
            backgroundImage: "none",
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            border: `1px solid ${p.border}`,
            borderRadius: radii.control,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 6, fontWeight: 600, height: 26 },
          outlined: { borderColor: p.border },
          // only the neutral chip is grey; primary/error chips keep their own colour
          colorDefault: { "&.MuiChip-filled": { backgroundColor: p.subtle } },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            backgroundColor: p.paper,
            "& .MuiOutlinedInput-notchedOutline": { borderColor: p.border },
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: p.textSecondary,
            },
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: { height: 3, borderRadius: "3px 3px 0 0" },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: "none", fontWeight: 650, minHeight: 44 },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 650,
            borderColor: p.border,
            color: p.textSecondary,
            "&.Mui-selected": {
              color: p.text,
              backgroundColor: p.subtle,
              borderColor: p.textSecondary,
            },
          },
        },
      },
      MuiLink: {
        defaultProps: { underline: "hover" },
        styleOverrides: { root: { textUnderlineOffset: "0.2em" } },
      },
      MuiAlert: { styleOverrides: { root: { borderRadius: radii.control } } },
      MuiTooltip: { styleOverrides: { tooltip: { fontSize: "0.8rem" } } },
      MuiDivider: { styleOverrides: { root: { borderColor: p.border } } },
    },
  });
}
