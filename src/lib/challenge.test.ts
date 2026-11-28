import { describe, expect, it } from "vitest";
import {
  challengeLink,
  challengeScreen,
  ChallengeInfo,
  inviteHeadline,
  recentCreated,
  rememberCreated,
  safeNext,
} from "./challenge";

const open: ChallengeInfo = {
  challengeId: "abc_123-XY",
  creator: "ana",
  timeControl: "5+3",
  rated: true,
  status: "open",
};
const signedIn = { signedIn: true, isGuest: false, createdHere: false };

describe("challenge links", () => {
  it("builds the /challenge link and encodes the id", () => {
    expect(challengeLink("https://pawn-up.vercel.app", "abc_123-XY")).toBe(
      "https://pawn-up.vercel.app/challenge?id=abc_123-XY"
    );
    expect(challengeLink("http://x", "a b")).toBe(
      "http://x/challenge?id=a%20b"
    );
  });

  it("only goes back to a path on this site after signing in", () => {
    expect(safeNext("/challenge?id=abc")).toBe("/challenge?id=abc");
    expect(safeNext("//evil.example/x")).toBeNull();
    expect(safeNext("https://evil.example")).toBeNull();
    expect(safeNext("javascript:alert(1)")).toBeNull();
    expect(safeNext("/\\evil.example")).toBeNull();
    expect(safeNext(["/a"])).toBeNull();
    expect(safeNext(undefined)).toBeNull();
  });

  it("says who invites you to what", () => {
    expect(inviteHeadline(open)).toBe("ana invites you to a 5+3 Rated game");
    expect(inviteHeadline({ ...open, rated: false, creator: "Guest" })).toBe(
      "Guest invites you to a 5+3 Casual game"
    );
  });
});

describe("which screen /challenge shows", () => {
  it("waits, then reports an unknown, closed or taken link", () => {
    expect(challengeScreen({ info: null, ...signedIn })).toBe("loading");
    expect(challengeScreen({ info: "not_found", ...signedIn })).toBe(
      "not_found"
    );
    for (const status of ["expired", "cancelled"] as const)
      expect(challengeScreen({ info: { ...open, status }, ...signedIn })).toBe(
        "unavailable"
      );
    expect(
      challengeScreen({ info: { ...open, status: "taken" }, ...signedIn })
    ).toBe("taken");
  });

  it("tells the creator to share their own link", () => {
    expect(
      challengeScreen({ info: open, ...signedIn, createdHere: true })
    ).toBe("own");
  });

  it("asks a signed-out visitor to sign in first", () => {
    expect(challengeScreen({ info: open, ...signedIn, signedIn: false })).toBe(
      "sign_in"
    );
  });

  it("a Guest needs an account for a rated Challenge but may accept a casual one", () => {
    expect(challengeScreen({ info: open, ...signedIn, isGuest: true })).toBe(
      "needs_account"
    );
    expect(
      challengeScreen({
        info: { ...open, rated: false },
        ...signedIn,
        isGuest: true,
      })
    ).toBe("accept");
  });

  it("offers Accept to a signed-in User", () => {
    expect(challengeScreen({ info: open, ...signedIn })).toBe("accept");
  });
});

describe("remembering the Challenges this browser created", () => {
  it("keeps the newest first, without repeats", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as unknown as Storage;
    rememberCreated("a", storage);
    rememberCreated("b", storage);
    rememberCreated("a", storage);
    expect(recentCreated(storage)).toEqual(["a", "b"]);
  });

  it("treats broken storage as empty", () => {
    const broken = {
      getItem: () => "{not json",
    } as unknown as Storage;
    expect(recentCreated(broken)).toEqual([]);
  });
});
