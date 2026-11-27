import { describe, expect, it } from "vitest";
import {
  ClockReading,
  bestOffsetMs,
  displayedClockMs,
  formatClock,
  sampleFromPing,
  secondsUntil,
} from "./clock";

// fake time: the server read 1_000_000 when White still had 180 s and Black 170 s
const reading: ClockReading = {
  clock: { white: 180_000, black: 170_000 },
  serverTime: 1_000_000,
  sideToMove: "w",
  status: "live",
};

describe("displayedClockMs", () => {
  it("counts down the side to move only", () => {
    expect(displayedClockMs(reading, "w", 1_004_000, 0)).toBe(176_000);
    expect(displayedClockMs(reading, "b", 1_004_000, 0)).toBe(170_000);
  });

  it("uses the measured offset between the client and server clocks", () => {
    // this client's clock is 5 s behind the server's: at client time 999_000 the server says 1_004_000
    expect(displayedClockMs(reading, "w", 999_000, 5_000)).toBe(176_000);
  });

  it("never goes below zero, and does not decide a flag", () => {
    expect(displayedClockMs(reading, "w", 1_000_000 + 999_999, 0)).toBe(0);
    expect(
      displayedClockMs(
        { ...reading, clock: { white: 0, black: 5 } },
        "w",
        2_000_000,
        0
      )
    ).toBe(0);
  });

  it("does not run backwards if the client clock reads earlier than the message", () => {
    expect(displayedClockMs(reading, "w", 990_000, 0)).toBe(180_000);
  });

  it("stops both clocks when the game is over", () => {
    const over = { ...reading, status: "finished" as const };
    expect(displayedClockMs(over, "w", 1_050_000, 0)).toBe(180_000);
  });

  it("switches which side counts down when the side to move changes", () => {
    const blackToMove = { ...reading, sideToMove: "b" as const };
    expect(displayedClockMs(blackToMove, "b", 1_003_500, 0)).toBe(166_500);
    expect(displayedClockMs(blackToMove, "w", 1_003_500, 0)).toBe(180_000);
  });
});

describe("clock offset", () => {
  it("reads the offset at the midpoint of the round trip", () => {
    // sent at 100, pong back at 300, the server said 10_250 -> the server is ~10_050 ahead
    expect(sampleFromPing(100, 300, 10_250)).toEqual({
      offsetMs: 10_050,
      rttMs: 200,
    });
  });

  it("trusts the sample with the shortest round trip", () => {
    expect(
      bestOffsetMs([
        { offsetMs: 120, rttMs: 400 },
        { offsetMs: 100, rttMs: 40 },
        { offsetMs: 90, rttMs: 90 },
      ])
    ).toBe(100);
    expect(bestOffsetMs([])).toBe(0);
  });
});

describe("formatClock", () => {
  it("shows minutes and seconds", () => {
    expect(formatClock(180_000)).toBe("3:00");
    expect(formatClock(754_000)).toBe("12:34");
    expect(formatClock(3_909_000)).toBe("1:05:09");
  });

  it("rounds whole seconds up so a clock never shows less than it has", () => {
    expect(formatClock(10_001)).toBe("0:11");
    expect(formatClock(10_000)).toBe("0:10");
  });

  it("shows tenths under ten seconds and never goes negative", () => {
    expect(formatClock(9_999)).toBe("0:09.9");
    expect(formatClock(9_400)).toBe("0:09.4");
    expect(formatClock(50)).toBe("0:00.0");
    expect(formatClock(-300)).toBe("0:00.0");
  });
});

describe("secondsUntil", () => {
  it("counts whole seconds to a server deadline, never below zero", () => {
    expect(secondsUntil(1_060_000, 1_000_000, 0)).toBe(60);
    expect(secondsUntil(1_060_000, 1_000_500, 0)).toBe(60);
    expect(secondsUntil(1_060_000, 1_059_001, 0)).toBe(1);
    expect(secondsUntil(1_060_000, 1_100_000, 0)).toBe(0);
  });
});
