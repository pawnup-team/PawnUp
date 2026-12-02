import { describe, expect, it } from "vitest";
import { passwordChangeError } from "./password";

const ok = {
  current: "old password",
  next: "new password!",
  confirm: "new password!",
};

describe("passwordChangeError", () => {
  it("lets a valid change through", () => {
    expect(passwordChangeError(ok)).toBeNull();
  });

  it("asks for the current password first", () => {
    expect(passwordChangeError({ ...ok, current: "" })).toMatch(
      /current password/
    );
  });

  it("enforces the server's length rules, 8 to 128 characters", () => {
    expect(
      passwordChangeError({ ...ok, next: "short", confirm: "short" })
    ).toMatch(/at least 8/);
    const seven = "1234567";
    expect(passwordChangeError({ ...ok, next: seven, confirm: seven })).toMatch(
      /at least 8/
    );
    const eight = "12345678";
    expect(
      passwordChangeError({ ...ok, next: eight, confirm: eight })
    ).toBeNull();
    const max = "x".repeat(128);
    expect(passwordChangeError({ ...ok, next: max, confirm: max })).toBeNull();
    const tooLong = "x".repeat(129);
    expect(
      passwordChangeError({ ...ok, next: tooLong, confirm: tooLong })
    ).toMatch(/at most 128/);
  });

  it("wants the new password typed twice the same", () => {
    expect(passwordChangeError({ ...ok, confirm: "something else" })).toMatch(
      /do not match/
    );
  });

  it("refuses a new password equal to the current one", () => {
    expect(
      passwordChangeError({
        current: "same password",
        next: "same password",
        confirm: "same password",
      })
    ).toMatch(/same as the current/);
  });
});
