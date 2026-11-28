import { describe, expect, it } from "vitest";
import { gameInfo } from "./gameInfo";

describe("gameInfo", () => {
  it("keeps the Result and the Termination apart", () => {
    expect(
      gameInfo({
        site: "PawnUp",
        date: "2026.11.28",
        result: "1-0",
        termination: "chessman won on time",
      })
    ).toEqual({
      site: "PawnUp",
      date: "2026.11.28",
      result: "1-0",
      termination: "chessman won on time",
    });
  });

  it("shows an unknown or partly unknown date as Unknown", () => {
    expect(gameInfo({ date: "????.??.??" }).date).toBe("Unknown");
    expect(gameInfo({ date: "2026.??.??" }).date).toBe("Unknown");
    expect(gameInfo({ date: "" }).date).toBe("Unknown");
    expect(gameInfo({}).date).toBe("Unknown");
  });

  it("has no Termination line when the PGN gives none, and an unfinished Result reads Unknown", () => {
    const info = gameInfo({ site: "?", result: "*", termination: "?" });
    expect(info).toEqual({
      site: "Unknown",
      date: "Unknown",
      result: "Unknown",
      termination: null,
    });
  });
});
