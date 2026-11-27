import { describe, expect, it } from "vitest";
import { SEEK_ERROR_CODES, seekErrorMessage } from "./seekErrors";

describe("seekErrorMessage", () => {
  it("has a plain sentence for every Seek error the server can send", () => {
    for (const code of SEEK_ERROR_CODES)
      expect(seekErrorMessage(code, "FALLBACK")).not.toBe("FALLBACK");
  });

  it("explains the three the Lobby is most likely to show", () => {
    expect(seekErrorMessage("guests_cannot_play_rated", "")).toMatch(
      /account/i
    );
    expect(seekErrorMessage("already_in_game", "")).toMatch(
      /already in a game/i
    );
    expect(seekErrorMessage("bad_time_control", "")).toMatch(/Time Control/);
  });

  it("falls back to the server's own message for an unknown code", () => {
    expect(seekErrorMessage("something_new", "From the server")).toBe(
      "From the server"
    );
  });
});
