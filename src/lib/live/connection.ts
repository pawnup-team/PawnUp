import type { ClientMessage, ServerMessage } from "@/types/live";
import { PING_INTERVAL_MS } from "@/types/live";
import { API_URL } from "../api";
import { loadSession, clearSession } from "../session";
import { OffsetSample, bestOffsetMs, sampleFromPing } from "./clock";

/**
 * ONE WebSocket for the whole app (Lobby and game pages share it).
 *
 *   idle         not started, or stopped
 *   connecting   first attempt in progress
 *   waking       first attempt still waiting after a couple of seconds: Render's free host is
 *                starting up (up to a minute); not an error
 *   connected    the server answered our `auth`
 *   reconnecting an established connection was lost; trying again with a growing delay
 *   offline      the browser reports no network
 *
 * Handshake: `auth` is always the first message of every socket, then (if a game page asked for
 * one) `join_game`, which is also how a dropped player gets the full game_state back.
 */
export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "waking"
  | "connected"
  | "reconnecting"
  | "offline";

/** The slice of the browser WebSocket we use, so tests can supply a fake. */
export interface SocketLike {
  send(data: string): void;
  close(code?: number): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
}

export interface ConnectionOptions {
  url: string;
  getToken: () => string | null;
  createSocket?: (url: string) => SocketLike;
  now?: () => number;
  random?: () => number;
  wakingAfterMs?: number;
  /** a 4401 close: the server refused our token */
  onUnauthorised?: () => void;
}

/** http(s)://host -> ws(s)://host/ws */
export const toWsUrl = (apiUrl: string): string =>
  `${apiUrl.replace(/\/+$/, "").replace(/^http/, "ws")}/ws`;

const BACKOFF_START_MS = 1_000;
const BACKOFF_CAP_MS = 15_000;

/** 1 s, 2 s, 4 s, 8 s, then 15 s, each +-25%: not a thundering herd after a server restart. */
export const reconnectDelayMs = (
  attempt: number,
  random = Math.random
): number => {
  const base = Math.min(BACKOFF_CAP_MS, BACKOFF_START_MS * 2 ** attempt);
  return Math.round(base * (0.75 + 0.5 * random()));
};

export const CLOSE_UNAUTHORISED = 4401;

export class LiveConnection {
  private socket: SocketLike | null = null;
  private status: ConnectionStatus = "idle";
  private started = false;
  private everConnected = false;
  private attempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private wakingTimer: ReturnType<typeof setTimeout> | undefined;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private pingSentAt: number | null = null;
  private desiredGameId: string | null = null;
  private activeGameId: string | null = null;
  private samples: OffsetSample[] = [];
  private messageListeners = new Set<(message: ServerMessage) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();
  private unauthorised: (() => void) | undefined;

  constructor(private readonly options: ConnectionOptions) {
    this.unauthorised = options.onUnauthorised;
  }

  // ---- observing -------------------------------------------------------------------------

  getStatus = (): ConnectionStatus => this.status;

  subscribeStatus = (listener: (status: ConnectionStatus) => void) => {
    this.statusListeners.add(listener);
    return () => void this.statusListeners.delete(listener);
  };

  subscribe = (listener: (message: ServerMessage) => void) => {
    this.messageListeners.add(listener);
    return () => void this.messageListeners.delete(listener);
  };

  setUnauthorisedHandler(handler: (() => void) | undefined) {
    this.unauthorised = handler;
  }

  /**
   * The Live Game this participant is in, if any: set by auth_ok and game_start, cleared by
   * game_over. The Lobby uses it for the "Return to your game" banner.
   */
  getActiveGameId = (): string | null => this.activeGameId;

  /** server time minus client time, from the ping with the shortest round trip */
  getOffsetMs = (): number => bestOffsetMs(this.samples);

  // ---- control ---------------------------------------------------------------------------

  start() {
    if (this.started) return;
    this.started = true;
    this.attempt = 0;
    this.open();
  }

  stop() {
    this.started = false;
    this.activeGameId = null;
    this.clearTimers();
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    this.setStatus("idle");
  }

  /** Ask for the game's full state now, and again after every reconnection. */
  joinGame(gameId: string) {
    this.desiredGameId = gameId;
    if (this.status === "connected") this.send({ type: "join_game", gameId });
  }

  leaveGame() {
    this.desiredGameId = null;
  }

  /** false if the socket is not authenticated yet; nothing is queued (the server is the truth) */
  send(message: ClientMessage): boolean {
    if (this.status !== "connected" || !this.socket) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  /** The tab came back or the network returned: do not wait out the backoff. */
  nudge() {
    if (!this.started) return;
    const socket = this.socket;
    if (this.status === "connected" && socket) {
      // A phone may have killed the socket while the tab slept without telling us. Ping now and
      // give the pong 5 s; if it does not come the socket is dead, so drop it and reconnect.
      if (this.pingSentAt !== null) return;
      const sentAt = (this.pingSentAt = this.now());
      socket.send(JSON.stringify({ type: "ping" }));
      setTimeout(() => {
        if (this.socket === socket && this.pingSentAt === sentAt)
          socket.close();
      }, 5_000);
      return;
    }
    if (socket) return; // an attempt is already running
    clearTimeout(this.reconnectTimer);
    this.open();
  }

  // ---- internals -------------------------------------------------------------------------

  private now = () => (this.options.now ?? Date.now)();

  private setStatus(status: ConnectionStatus) {
    if (status === this.status) return;
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status));
  }

  private clearTimers() {
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.wakingTimer);
    clearInterval(this.pingTimer);
    this.pingSentAt = null;
  }

  private open() {
    const token = this.options.getToken();
    if (!token) {
      this.started = false;
      this.setStatus("idle"); // not signed in: nothing to connect as
      return;
    }
    this.setStatus(this.everConnected ? "reconnecting" : "connecting");

    // a first attempt that is still waiting: the host is probably waking up
    this.wakingTimer = setTimeout(() => {
      if (this.status === "connecting") this.setStatus("waking");
    }, this.options.wakingAfterMs ?? 2_000);

    const socket = (
      this.options.createSocket ??
      // the browser's handlers take event objects; SocketLike only needs what we read from them
      ((u) => new WebSocket(u) as unknown as SocketLike)
    )(this.options.url);
    this.socket = socket;
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "auth", token })); // always the first message
    };
    socket.onmessage = (event) => this.onMessage(socket, event.data);
    socket.onclose = (event) => this.onClose(socket, event.code);
  }

  private onMessage(socket: SocketLike, data: string) {
    if (socket !== this.socket) return;
    let message: ServerMessage;
    try {
      message = JSON.parse(data) as ServerMessage;
    } catch {
      return;
    }

    if (message.type === "game_start") {
      this.activeGameId = message.gameId;
    } else if (
      message.type === "game_over" &&
      message.gameId === this.activeGameId
    ) {
      this.activeGameId = null;
    }

    if (message.type === "auth_ok") {
      this.activeGameId = message.activeGameId;
      clearTimeout(this.wakingTimer);
      this.attempt = 0;
      this.everConnected = true;
      this.setStatus("connected");
      this.startPinging(socket);
      if (this.desiredGameId)
        this.send({ type: "join_game", gameId: this.desiredGameId });
    } else if (message.type === "pong" && this.pingSentAt !== null) {
      this.samples = [
        ...this.samples.slice(-19),
        sampleFromPing(this.pingSentAt, this.now(), message.serverTime),
      ];
      this.pingSentAt = null;
    } else if (message.type === "game_state" || message.type === "move") {
      // a weaker clue about the offset (no round trip measured), used until a ping answers
      if (this.samples.length === 0)
        this.samples = [
          { offsetMs: message.serverTime - this.now(), rttMs: 10_000 },
        ];
    }
    this.messageListeners.forEach((listener) => listener(message));
  }

  private startPinging(socket: SocketLike) {
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.pingSentAt !== null) {
        // the last ping was never answered: the connection is dead, so drop it and reconnect
        socket.close();
        return;
      }
      this.pingSentAt = this.now();
      socket.send(JSON.stringify({ type: "ping" }));
    }, PING_INTERVAL_MS);
  }

  private onClose(socket: SocketLike, code: number) {
    if (socket !== this.socket) return;
    this.socket = null;
    this.clearTimers();

    if (code === CLOSE_UNAUTHORISED) {
      this.started = false;
      this.setStatus("idle");
      clearSession();
      this.unauthorised?.();
      return;
    }
    if (!this.started) {
      this.setStatus("idle");
      return;
    }
    this.setStatus(
      typeof navigator !== "undefined" && navigator.onLine === false
        ? "offline"
        : "reconnecting"
    );
    this.reconnectTimer = setTimeout(
      () => this.open(),
      reconnectDelayMs(this.attempt++, this.options.random)
    );
  }
}

// ---- the app's one connection ------------------------------------------------------------

let shared: LiveConnection | null = null;

export function getLiveConnection(): LiveConnection {
  if (!shared) {
    shared = new LiveConnection({
      url: toWsUrl(API_URL),
      getToken: () => loadSession()?.token ?? null,
    });
    if (typeof window !== "undefined") {
      const nudge = () => shared?.nudge();
      window.addEventListener("online", nudge);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") nudge();
      });
    }
  }
  return shared;
}
