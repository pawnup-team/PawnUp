import type { BoardScheme } from "@/theme/tokens";
import tinycolor from "tinycolor2";

/** Whichever of the scheme's two inks reads better on `background`. */
export const bestInk = (background: string, scheme: BoardScheme): string =>
  tinycolor.readability(background, scheme.inkDark) >=
  tinycolor.readability(background, scheme.inkLight)
    ? scheme.inkDark
    : scheme.inkLight;
