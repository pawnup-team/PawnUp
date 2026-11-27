import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiRequest,
  fetchGamePgn,
  setUnauthorisedHandler,
} from "./api";
import { clearSession } from "./session";

vi.mock("./session", () => ({ clearSession: vi.fn() }));

const reply = (status: number, body: unknown, raw = false) =>
  vi.fn(
    async () =>
      new Response(raw ? (body as string) : JSON.stringify(body), { status })
  ) as unknown as typeof fetch;

const handler = vi.fn();
beforeEach(() => {
  handler.mockReset();
  vi.mocked(clearSession).mockReset();
  setUnauthorisedHandler(handler);
});

describe("a 401 from any REST call", () => {
  it("clears the session and tells the app to go to /login", async () => {
    await expect(
      apiRequest("/games/x", {
        token: "tok",
        fetchImpl: reply(401, { detail: "invalid or missing token" }),
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(clearSession).toHaveBeenCalledOnce();
    expect(handler).toHaveBeenCalledOnce();
  });

  it("does the same for a plain GET, not only /auth/me", async () => {
    await expect(
      apiRequest("/anything/else", {
        token: "tok",
        method: "GET",
        fetchImpl: reply(401, {}),
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledOnce();
  });

  it("leaves everyone signed in after a wrong password (a 401 with no token sent)", async () => {
    await expect(
      apiRequest("/auth/login", {
        method: "POST",
        body: { username: "a", password: "b" },
        fetchImpl: reply(401, { detail: "wrong username or password" }),
      })
    ).rejects.toMatchObject({ message: "wrong username or password" });
    expect(clearSession).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it("ignores other errors, even with a token", async () => {
    await expect(
      apiRequest("/x", {
        token: "tok",
        fetchImpl: reply(404, { detail: "no such game" }),
      })
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      apiRequest("/x", { token: "tok", fetchImpl: reply(500, {}) })
    ).rejects.toMatchObject({ status: 500 });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("reading a text reply", () => {
  it("returns the PGN text as it is", async () => {
    const pgn = '[Event "PawnUp Game"]\n\n1. e4 e5 *\n';
    const fetchImpl = reply(200, pgn, true);
    const text = await apiRequest<string>("/games/g/pgn", {
      parse: "text",
      fetchImpl,
    });
    expect(text).toBe(pgn);
  });

  it("fetchGamePgn asks for the game's pgn by its id", async () => {
    const fetchImpl = reply(200, "1. e4 *", true);
    vi.stubGlobal("fetch", fetchImpl);
    expect(await fetchGamePgn("a b")).toBe("1. e4 *");
    expect(
      (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]
    ).toMatch(/\/games\/a%20b\/pgn$/);
    vi.unstubAllGlobals();
  });
});
