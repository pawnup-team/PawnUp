import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BLITZ_BELOW,
  BULLET_BELOW,
  LOBBY_TIME_CONTROLS,
  MOVES_PER_GAME,
  RAPID_BELOW,
  RatingCategory,
  describeTimeControl,
  lobbyGroups,
  ratingCategory,
} from "./timeControls";

// The backend source is the authority: read it, never copy it from memory.
const read = (path: string) => readFileSync(path, "utf8");
const timeControlPy = read("backend/pawnup/domain/time_control.py");
const ratingCategoryPy = read("backend/pawnup/domain/rating_category.py");

const pyNumber = (name: string): number => {
  const match = new RegExp(`^${name}\\s*=\\s*(\\d+)`, "m").exec(
    ratingCategoryPy
  );
  if (!match) throw new Error(`${name} not found in rating_category.py`);
  return Number(match[1]);
};

describe("Time Control List", () => {
  it("is exactly the backend's LOBBY_TIME_CONTROLS, in order", () => {
    const block = /LOBBY_TIME_CONTROLS[^=]*=\s*\(([\s\S]*?)\)/.exec(
      timeControlPy
    );
    expect(block).not.toBeNull();
    const backend = [
      ...(block as RegExpExecArray)[1].matchAll(/"(\d+\+\d+)"/g),
    ].map((m) => m[1]);
    expect(backend.length).toBeGreaterThan(0);
    expect([...LOBBY_TIME_CONTROLS]).toEqual(backend);
  });
});

describe("Rating Category rules", () => {
  it("use the backend's thresholds", () => {
    expect(MOVES_PER_GAME).toBe(pyNumber("_MOVES_PER_GAME"));
    expect(BULLET_BELOW).toBe(pyNumber("_BULLET_BELOW"));
    expect(BLITZ_BELOW).toBe(pyNumber("_BLITZ_BELOW"));
    expect(RAPID_BELOW).toBe(pyNumber("_RAPID_BELOW"));
  });

  it("put every Time Control in the same category as the backend would", () => {
    const backendCategory = (text: string): string => {
      const [minutes, increment] = text.split("+").map(Number);
      const estimated = minutes * 60 + pyNumber("_MOVES_PER_GAME") * increment;
      if (estimated < pyNumber("_BULLET_BELOW")) return "bullet";
      if (estimated < pyNumber("_BLITZ_BELOW")) return "blitz";
      if (estimated < pyNumber("_RAPID_BELOW")) return "rapid";
      return "classical";
    };
    for (const tc of LOBBY_TIME_CONTROLS)
      expect(ratingCategory(tc)).toBe(backendCategory(tc));
  });

  it("groups the list fastest category first, each Time Control once", () => {
    const groups = lobbyGroups();
    expect(groups.map((g) => g.category)).toEqual([
      RatingCategory.Bullet,
      RatingCategory.Blitz,
      RatingCategory.Rapid,
      RatingCategory.Classical,
    ]);
    expect(groups.flatMap((g) => g.timeControls)).toEqual([
      ...LOBBY_TIME_CONTROLS,
    ]);
  });
});

describe("describeTimeControl", () => {
  it("writes minutes and increment in words", () => {
    expect(describeTimeControl("5+3")).toBe("5 min + 3 s");
    expect(describeTimeControl("30+0")).toBe("30 min");
  });
});
