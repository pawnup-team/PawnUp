/**
 * PawnUp design tokens. The look itself lives in src/app/globals.css (two daisyUI themes,
 * `pawnup-light` and `pawnup-dark`); the palettes below mirror its colours so the page can
 * paint the right background before any CSS loads (app/layout.tsx), and the board keeps its
 * own colour schemes. Change a colour in both places.
 *
 *  - One theme colour for the whole app: orange (#FF8A3D) on ivory (light) or warm charcoal
 *    (dark). Green and red appear only as success and error states.
 *  - Flat colour only: no gradients, no glow.
 *  - Pages sit on the flat page colour with a few faint chess-piece silhouettes
 *    (components/BackdropArt).
 *  - One surface rule: a card is `paper`, borderless, softly raised (`.pu-card`). A 1px
 *    `border` hairline belongs only to controls and tiles; the accent marks the active one.
 *
 * TYPE: Archivo (variable, width axis) for headings, Figtree (variable) for UI and body, both
 * self-hosted through @fontsource-variable (imported in app/providers.tsx). Numerals that
 * change (clocks, ratings, evaluations) use tabular figures (`.tabular`).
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
  /** warm counterpoint to the accent: live state, small highlights (as text on paper too) */
  warm: string;
  /** raised surfaces: menus, dialogs, the hover state of a card */
  elevated: string;
}

export const palettes: Record<Mode, Palette> = {
  light: {
    bg: "#FFF9F3",
    paper: "#FFFFFF",
    subtle: "#F7ECE0",
    border: "#F0E2D2",
    text: "#1E1912",
    textSecondary: "#5F5444",
    textDisabled: "#A59A88",
    accent: "#FF8A3D",
    accentHover: "#F27624",
    onAccent: "#2A1608",
    accentText: "#B14E17",
    success: "#2F7D4F",
    warning: "#8A5200",
    error: "#BE3A2E",
    info: "#2A5C94",
    warm: "#B14E17",
    elevated: "#FFFFFF",
  },
  dark: {
    bg: "#0F0C0A",
    paper: "#1A1511",
    subtle: "#251F19",
    border: "#2A231C",
    text: "#FBF3E8",
    textSecondary: "#C4B8A2",
    textDisabled: "#80745F",
    accent: "#FF9249",
    accentHover: "#FFA660",
    onAccent: "#2A1608",
    accentText: "#EE9150",
    success: "#5CC48C",
    warning: "#E8B04A",
    error: "#FF8577",
    info: "#7FAEE3",
    warm: "#EE9150",
    elevated: "#251F16",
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

/** The two page colours as CSS variables, so the first paint is already right. */
export function cssVariables(mode: Mode): Record<string, string> {
  const p = palettes[mode];
  return { "--background": p.bg, "--foreground": p.text };
}

/** The theme's storage key (kept from the first version, so a stored choice survives). */
export const THEME_STORAGE_KEY = "useDarkMode";
