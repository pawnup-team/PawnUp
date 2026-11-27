import { describe, expect, it } from "vitest";
import { formatDelta, formatRating, formatRatingChange } from "./ratings";

describe("ratings on screen", () => {
  it("rounds a Rating and marks a Provisional one with a question mark", () => {
    expect(formatRating(1511.6, false)).toBe("1512");
    expect(formatRating(1511.6, true)).toBe("1512?");
  });

  it("writes a gain with a plus, a loss with a minus sign and no change as ±0", () => {
    expect(formatDelta(1500, 1512.4)).toBe("+12");
    expect(formatDelta(1500, 1488)).toBe("−12");
    expect(formatDelta(1500, 1500.3)).toBe("±0");
  });

  it("writes a Rating Change as before → after (delta), consistently rounded", () => {
    expect(formatRatingChange(1500, 1662.4)).toBe("1500 → 1662 (+162)");
    expect(formatRatingChange(1499.6, 1337.5)).toBe("1500 → 1338 (−162)");
    expect(formatRatingChange(1500, 1662.4, true)).toBe("1500 → 1662? (+162)");
  });
});
