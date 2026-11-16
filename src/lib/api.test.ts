import { describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./api";
import { clearSession, loadSession, saveSession } from "./session";

const reply = (status: number, body: unknown) =>
  vi.fn(
    async () => new Response(JSON.stringify(body), { status })
  ) as unknown as typeof fetch;

describe("apiRequest", () => {
  it("sends the bearer token and JSON body", async () => {
    const fetchImpl = reply(200, { ok: true });
    await apiRequest("/x", {
      method: "POST",
      body: { a: 1 },
      token: "tok",
      baseUrl: "http://api",
      fetchImpl,
    });
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0];
    expect(url).toBe("http://api/x");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(init.body).toBe('{"a":1}');
  });

  it("turns a FastAPI detail string into the error message", async () => {
    await expect(
      apiRequest("/x", {
        fetchImpl: reply(401, { detail: "wrong username or password" }),
      })
    ).rejects.toMatchObject({
      status: 401,
      message: "wrong username or password",
    });
  });

  it("uses the first validation message for a 422", async () => {
    await expect(
      apiRequest("/x", {
        fetchImpl: reply(422, { detail: [{ msg: "too short" }] }),
      })
    ).rejects.toMatchObject({ status: 422, message: "too short" });
  });

  it("reports an unreachable server as status 0", async () => {
    const down = vi.fn(async () => {
      throw new TypeError("failed to fetch");
    }) as unknown as typeof fetch;
    const error = (await apiRequest("/x", { fetchImpl: down }).catch(
      (e) => e
    )) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
  });
});

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

describe("session storage", () => {
  const response = {
    access_token: "tok",
    participant: { id: "1", is_guest: false, username: "Ana" },
  };

  it("saves, loads and clears a session", () => {
    const storage = memory();
    saveSession(response, storage);
    expect(loadSession(storage)?.token).toBe("tok");
    clearSession(storage);
    expect(loadSession(storage)).toBeNull();
  });

  it("treats corrupt or throwing storage as signed out", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadSession({ getItem: () => "{not json" })).toBeNull();
    expect(loadSession({ getItem: blocked })).toBeNull();
    expect(() => saveSession(response, { setItem: blocked })).not.toThrow();
  });
});
