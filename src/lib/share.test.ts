import { describe, expect, it, vi } from "vitest";
import { shareOrCopy } from "./share";

describe("share or copy", () => {
  it("uses the share sheet when there is one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    expect(
      await shareOrCopy("u", "t", { share, clipboard: { writeText } } as never)
    ).toBe("shared");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies when there is no share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(
      await shareOrCopy("u", "t", { clipboard: { writeText } } as never)
    ).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("u");
  });

  it("does not copy when the person closes the share sheet", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error(), { name: "AbortError" }));
    const writeText = vi.fn();
    expect(
      await shareOrCopy("u", "t", { share, clipboard: { writeText } } as never)
    ).toBe("failed");
    expect(writeText).not.toHaveBeenCalled();
  });
});
