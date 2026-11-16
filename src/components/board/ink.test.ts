import { boardSchemes, DEFAULT_BOARD_SCHEME } from "@/theme/tokens";
import tinycolor from "tinycolor2";
import { describe, expect, it } from "vitest";
import { bestInk } from "./ink";
import { parseBoardScheme } from "./states";

const AA = 4.5; // WCAG AA for normal text

describe("board schemes", () => {
  for (const scheme of Object.values(boardSchemes)) {
    it(`${scheme.label}: rank and file labels reach AA on every square and highlight`, () => {
      const backgrounds = [
        scheme.light,
        scheme.dark,
        scheme.lastMove.light,
        scheme.lastMove.dark,
        scheme.selected.light,
        scheme.selected.dark,
      ];
      for (const background of backgrounds) {
        const ink = bestInk(background, scheme);
        expect(tinycolor.readability(background, ink)).toBeGreaterThanOrEqual(
          AA
        );
      }
    });
  }

  it("Mocha is the default, Steel the only other choice", () => {
    expect(DEFAULT_BOARD_SCHEME).toBe("mocha");
    expect(Object.keys(boardSchemes)).toEqual(["mocha", "steel"]);
  });

  it("a saved scheme that no longer exists falls back to the default", () => {
    expect(parseBoardScheme("steel")).toBe("steel");
    expect(parseBoardScheme("walnut")).toBe("mocha");
    expect(parseBoardScheme(undefined)).toBe("mocha");
  });
});
