import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PING_INTERVAL_MS } from "@/types/live";
import {
  CLOSE_UNAUTHORISED,
  LiveConnection,
  SocketLike,
  reconnectDelayMs,
  toWsUrl,
} from "./connection";

class FakeSocket implements SocketLike {
  static all: FakeSocket[] = [];
  sent: unknown[] = [];
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.closed = true;
    this.onclose?.({ code: 1000 });
  }
  // test helpers
  serverOpens() {
    this.onopen?.();
  }
  serverSays(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  serverCloses(code: number) {
    this.onclose?.({ code });
  }
}

const AUTH_OK = {
  type: "auth_ok",
  participant: { id: "u", isGuest: false, username: "ana" },
  activeGameId: null,
};

let unauthorised: ReturnType<typeof vi.fn> & (() => void);
const make = (token: string | null = "tok") => {
  unauthorised = vi.fn() as typeof unauthorised;
  return new LiveConnection({
    url: "ws://api.test/ws",
    getToken: () => token,
    createSocket: (url) => new FakeSocket(url),
    random: () => 0.5, // no jitter: delays are exactly 1 s, 2 s, 4 s...
    onUnauthorised: unauthorised,
  });
};
const last = () => FakeSocket.all[FakeSocket.all.length - 1];
const connect = (conn: LiveConnection) => {
  conn.start();
  last().serverOpens();
  last().serverSays(AUTH_OK);
};

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("addresses and delays", () => {
  it("derives the socket URL from the API URL (http -> ws, https -> wss)", () => {
    expect(toWsUrl("http://localhost:8000")).toBe("ws://localhost:8000/ws");
    expect(toWsUrl("https://pawnup-api.onrender.com/")).toBe(
      "wss://pawnup-api.onrender.com/ws"
    );
  });

  it("backs off 1 s, 2 s, 4 s, 8 s and then holds at 15 s", () => {
    const delays = [0, 1, 2, 3, 4, 5, 9].map((n) =>
      reconnectDelayMs(n, () => 0.5)
    );
    expect(delays).toEqual([1000, 2000, 4000, 8000, 15000, 15000, 15000]);
  });

  it("jitters by at most 25% either way", () => {
    expect(reconnectDelayMs(2, () => 0)).toBe(3000);
    expect(reconnectDelayMs(2, () => 1)).toBe(5000);
  });
});

describe("the handshake", () => {
  it("sends auth first, and nothing else is accepted until the server answers it", () => {
    const conn = make();
    conn.start();
    expect(FakeSocket.all[0].url).toBe("ws://api.test/ws");
    FakeSocket.all[0].serverOpens();
    expect(FakeSocket.all[0].sent).toEqual([{ type: "auth", token: "tok" }]);
    expect(conn.send({ type: "ping" })).toBe(false);
    expect(FakeSocket.all[0].sent).toHaveLength(1);
    FakeSocket.all[0].serverSays(AUTH_OK);
    expect(conn.getStatus()).toBe("connected");
    expect(conn.send({ type: "seek", timeControl: "3+0", rated: false })).toBe(
      true
    );
  });

  it("does not connect without a token", () => {
    const conn = make(null);
    conn.start();
    expect(FakeSocket.all).toHaveLength(0);
    expect(conn.getStatus()).toBe("idle");
  });

  it("passes every server message to subscribers", () => {
    const conn = make();
    const seen: string[] = [];
    conn.subscribe((m) => seen.push(m.type));
    connect(conn);
    last().serverSays({
      type: "seek_queued",
      timeControl: "3+0",
      rated: false,
    });
    expect(seen).toEqual(["auth_ok", "seek_queued"]);
  });

  it("joins the wanted game right after auth, and at once if already connected", () => {
    const conn = make();
    conn.joinGame("g1");
    connect(conn);
    expect(last().sent).toEqual([
      { type: "auth", token: "tok" },
      { type: "join_game", gameId: "g1" },
    ]);
    conn.joinGame("g2");
    expect(last().sent.at(-1)).toEqual({ type: "join_game", gameId: "g2" });
  });

  it("says 'waking' when the host takes more than 2 s, then 'connected'", () => {
    const conn = make();
    const states: string[] = [];
    conn.subscribeStatus((s) => states.push(s));
    conn.start();
    vi.advanceTimersByTime(2_100);
    last().serverOpens();
    last().serverSays(AUTH_OK);
    expect(states).toEqual(["connecting", "waking", "connected"]);
  });
});

describe("the game this participant is in", () => {
  it("comes from auth_ok, is set by game_start and cleared by that game's game_over", () => {
    const conn = make();
    conn.start();
    last().serverOpens();
    last().serverSays({ ...AUTH_OK, activeGameId: "g1" });
    expect(conn.getActiveGameId()).toBe("g1");
    last().serverSays({
      type: "game_over",
      gameId: "other",
      result: "1-0",
      termination: "resignation",
    });
    expect(conn.getActiveGameId()).toBe("g1");
    last().serverSays({
      type: "game_over",
      gameId: "g1",
      result: "1-0",
      termination: "resignation",
    });
    expect(conn.getActiveGameId()).toBeNull();
    last().serverSays({
      type: "game_start",
      gameId: "g2",
      color: "w",
      game: {},
    });
    expect(conn.getActiveGameId()).toBe("g2");
  });

  it("is forgotten when the connection is stopped", () => {
    const conn = make();
    conn.start();
    last().serverOpens();
    last().serverSays({ ...AUTH_OK, activeGameId: "g1" });
    conn.stop();
    expect(conn.getActiveGameId()).toBeNull();
  });
});

describe("keeping alive", () => {
  it("pings every PING_INTERVAL_MS and learns the clock offset from the pong", () => {
    const conn = make();
    connect(conn);
    vi.advanceTimersByTime(PING_INTERVAL_MS);
    expect(last().sent.at(-1)).toEqual({ type: "ping" });
    vi.advanceTimersByTime(100); // pong comes back 100 ms later; the server's clock is 5 s ahead
    last().serverSays({ type: "pong", serverTime: Date.now() - 50 + 5_000 });
    expect(conn.getOffsetMs()).toBe(5_000);
    vi.advanceTimersByTime(PING_INTERVAL_MS);
    expect(
      last().sent.filter((m) => (m as { type: string }).type === "ping")
    ).toHaveLength(2);
  });

  it("drops a connection whose ping was never answered and reconnects", () => {
    const conn = make();
    connect(conn);
    vi.advanceTimersByTime(PING_INTERVAL_MS); // ping sent
    vi.advanceTimersByTime(PING_INTERVAL_MS); // still no pong
    expect(FakeSocket.all[0].closed).toBe(true);
    vi.advanceTimersByTime(1_000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it("when the tab returns, a missing pong within 5 s drops the socket", () => {
    const conn = make();
    connect(conn);
    conn.nudge();
    expect(last().sent.at(-1)).toEqual({ type: "ping" });
    vi.advanceTimersByTime(5_100);
    expect(FakeSocket.all[0].closed).toBe(true);
  });
});

describe("reconnection", () => {
  it("after a drop it waits, reconnects, re-authenticates and re-joins the game", () => {
    const conn = make();
    const states: string[] = [];
    conn.subscribeStatus((s) => states.push(s));
    conn.joinGame("g1");
    connect(conn);
    last().serverCloses(1006);
    expect(conn.getStatus()).toBe("reconnecting");
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1_000);
    expect(FakeSocket.all).toHaveLength(2);
    last().serverOpens();
    last().serverSays(AUTH_OK);
    expect(FakeSocket.all[1].sent).toEqual([
      { type: "auth", token: "tok" },
      { type: "join_game", gameId: "g1" },
    ]);
    expect(states.at(-1)).toBe("connected");
  });

  it("keeps retrying with a growing delay while the server is down", () => {
    const conn = make();
    connect(conn);
    last().serverCloses(1006);
    for (const wait of [1_000, 2_000, 4_000]) {
      vi.advanceTimersByTime(wait - 1);
      const before = FakeSocket.all.length;
      vi.advanceTimersByTime(1);
      expect(FakeSocket.all.length).toBe(before + 1);
      last().serverCloses(1006); // it never opens
    }
  });

  it("a successful reconnect resets the delay to 1 s", () => {
    const conn = make();
    connect(conn);
    last().serverCloses(1006);
    vi.advanceTimersByTime(1_000);
    last().serverCloses(1006);
    vi.advanceTimersByTime(2_000);
    last().serverOpens();
    last().serverSays(AUTH_OK);
    last().serverCloses(1006);
    vi.advanceTimersByTime(1_000);
    expect(FakeSocket.all).toHaveLength(4);
  });

  it("stop() closes the socket and does not reconnect", () => {
    const conn = make();
    connect(conn);
    conn.stop();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(conn.getStatus()).toBe("idle");
  });
});

describe("a refused token (close 4401)", () => {
  it("does not reconnect, clears the session and tells the app to go to /login", () => {
    const conn = make();
    conn.start();
    last().serverOpens();
    last().serverSays({ type: "error", code: "invalid_token", message: "no" });
    last().serverCloses(CLOSE_UNAUTHORISED);
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(unauthorised).toHaveBeenCalledOnce();
    expect(conn.getStatus()).toBe("idle");
  });
});
