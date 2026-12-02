/**
 * PawnUp design tokens: the single source of truth for colour, type, shape and depth.
 * Nothing else in src/ should hard-code a colour that belongs to the brand; read it from the
 * MUI theme (theme.palette.*) or, outside React, from here.
 *
 * IDENTITY
 *  - Neutrals are a cool slate (a faint blue in every grey) so surfaces read as one family.
 *  - One accent, "ember" (a burnt vermilion): the primary action, the current selection, the
 *    logo's pawn. It is used for actions and state, never as decoration on idle surfaces.
 *  - The board is "steel": pale blue-grey and steel-blue squares, the complement of the ember,
 *    so the accent never competes with the pieces.
 *
 * CONTRAST (WCAG AA, checked): body text on page and panels >= 7:1; secondary text >= 6.9:1;
 * white on ember (light mode) 4.89:1; dark ink on ember (dark mode) 7.36:1; ember as text on
 * the page background 4.56:1 (light) / 7.31:1 (dark).
 *
 * TYPE: Archivo (variable, width axis) for headings and display, Figtree (variable) for UI and
 * body. Both are self-hosted through @fontsource-variable (imported in pages/_app.tsx).
 * Numerals that change (clocks, ratings, evaluations) use tabular figures.
 */

export type Mode = "light" | "dark";

export interface Palette {
  /** page background */
  bg: string;
  /** cards, panels, the app bar */
  paper: string;
  /** inset surfaces: inputs, hovered rows, chips */
  subtle: string;
  /** 1px hairlines */
  border: string;
  text: string;
  textSecondary: string;
  textDisabled: string;
  accent: string;
  accentHover: string;
  /** text and icons that sit on the accent */
  onAccent: string;
  /** accent used as text or a thin line on bg/paper */
  accentText: string;
  success: string;
  warning: string;
  error: string;
  info: string;
}

export const palettes: Record<Mode, Palette> = {
  light: {
    bg: "#F6F7F9",
    paper: "#FFFFFF",
    subtle: "#EEF0F4",
    border: "#D8DCE3",
    text: "#14181F",
    textSecondary: "#4A5260",
    textDisabled: "#8A93A1",
    accent: "#C8441B",
    accentHover: "#A93614",
    onAccent: "#FFFFFF",
    accentText: "#B93C14",
    success: "#1B7A47",
    warning: "#8F5A00",
    error: "#C0312B",
    info: "#2A5C94",
  },
  dark: {
    bg: "#0E1116",
    paper: "#161A21",
    subtle: "#1D222B",
    border: "#2B323D",
    text: "#EDEFF3",
    textSecondary: "#A3ACBA",
    textDisabled: "#6B7585",
    accent: "#FF7A45",
    accentHover: "#FF9366",
    onAccent: "#1A0D06",
    accentText: "#FF7A45",
    success: "#4CC183",
    warning: "#E8B04A",
    error: "#FF7B73",
    info: "#7FAEE3",
  },
};

/**
 * Board colour schemes. Each one is a pair of square colours plus the colours of the two
 * highlights drawn on a square (the last move, and the piece you have selected), given for
 * both square tones so the highlight is a real colour rather than a tint over unknown paint.
 * `inkDark` / `inkLight` are the two inks the rank/file labels may use; the board picks
 * whichever contrasts more with the square it sits on. Every square and highlight colour below
 * keeps that label at >= 4.5:1 (WCAG AA), checked when the schemes were chosen.
 * The board hue setting still rotates whichever scheme is active.
 */
export interface BoardScheme {
  id: string;
  label: string;
  light: string;
  dark: string;
  lastMove: { light: string; dark: string };
  selected: { light: string; dark: string };
  /** the ring around a square a move would capture on: a muted red that reads on both tones */
  capture: { light: string; dark: string };
  inkDark: string;
  inkLight: string;
}

export const boardSchemes = {
  mocha: {
    id: "mocha",
    label: "Mocha",
    light: "#E8DECD",
    dark: "#7D6A58",
    lastMove: { light: "#F2BC95", dark: "#BE7A4E" },
    selected: { light: "#EDA26F", dark: "#D07538" },
    capture: { light: "#B23A2A", dark: "#E3705A" },
    inkDark: "#2A1B10",
    inkLight: "#FFF6E8",
  },
  steel: {
    id: "steel",
    label: "Steel",
    light: "#E5E8EE",
    dark: "#7B91AE",
    lastMove: { light: "#F4B791", dark: "#D08A62" },
    selected: { light: "#EE9A6A", dark: "#E07A45" },
    capture: { light: "#B23A3A", dark: "#E4786E" },
    inkDark: "#10192A",
    inkLight: "#F4F7FB",
  },
} as const satisfies Record<string, BoardScheme>;

export type BoardSchemeId = keyof typeof boardSchemes;
// Mocha: warm taupe with apricot highlights, chosen to sit beside the ember accent.
export const DEFAULT_BOARD_SCHEME: BoardSchemeId = "mocha";

/** The two sides' colours where a chess side is shown (clock badges, evaluation bar, graph). */
export const sideColors = { white: "#FFFFFF", black: "#262B33" } as const;

export const fonts = {
  display: '"Archivo Variable", "Archivo", system-ui, sans-serif',
  body: '"Figtree Variable", "Figtree", system-ui, sans-serif',
} as const;

/** Radii in px: controls, panels, the board frame. */
export const radii = { control: 8, panel: 12, board: 6 } as const;

/** Soft, offset shadows (never a zero-offset halo). Surfaces rely on borders first. */
export const shadows = {
  light: {
    raised:
      "0 1px 2px rgba(20, 24, 31, 0.06), 0 1px 1px rgba(20, 24, 31, 0.04)",
    overlay:
      "0 8px 24px rgba(20, 24, 31, 0.14), 0 2px 6px rgba(20, 24, 31, 0.08)",
  },
  dark: {
    raised: "0 1px 2px rgba(0, 0, 0, 0.4)",
    overlay: "0 8px 24px rgba(0, 0, 0, 0.5), 0 2px 6px rgba(0, 0, 0, 0.35)",
  },
} as const;
