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

/** The default board colours ("steel"). The board hue setting still rotates them. */
export const boardColors = {
  light: "#E5E8EE",
  dark: "#7B91AE",
} as const;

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
