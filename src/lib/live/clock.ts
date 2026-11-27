import type { ClockMs, ColorCode } from "@/types/live";

/**
 * Clock display. The server keeps the Clocks; the client only draws them. A message says "White
 * had 179 000 ms at serverTime T". To show the time now we need the server's "now", which is the
 * client's "now" plus an offset measured from pings. Nothing here decides a flag: at zero the
 * display stops and waits for the server's game_over.
 */

export interface OffsetSample {
  /** server time minus client time, ms */
  offsetMs: number;
  /** how long the round trip took: smaller means a more trustworthy sample */
  rttMs: number;
}

/** One ping/pong: the pong's serverTime was read about halfway through the round trip. */
export const sampleFromPing = (
  sentAt: number,
  receivedAt: number,
  serverTime: number
): OffsetSample => ({
  offsetMs: serverTime - (sentAt + receivedAt) / 2,
  rttMs: receivedAt - sentAt,
});

/** The offset from the sample with the shortest round trip (0 until there is one). */
export const bestOffsetMs = (samples: readonly OffsetSample[]): number =>
  samples.reduce<OffsetSample | null>(
    (best, s) => (best === null || s.rttMs < best.rttMs ? s : best),
    null
  )?.offsetMs ?? 0;

export interface ClockReading {
  clock: ClockMs;
  /** the server's clock when `clock` was true */
  serverTime: number;
  sideToMove: ColorCode;
  status: "live" | "finished";
}

/**
 * The time to show for `side`, in ms. Only the side to move counts down, only while the game is
 * live; the result is never below 0 and never negative-zero.
 */
export function displayedClockMs(
  reading: ClockReading,
  side: ColorCode,
  clientNowMs: number,
  offsetMs: number
): number {
  const base = side === "w" ? reading.clock.white : reading.clock.black;
  if (reading.status !== "live" || reading.sideToMove !== side)
    return Math.max(0, base);
  const serverNow = clientNowMs + offsetMs;
  const elapsed = Math.max(0, serverNow - reading.serverTime);
  return Math.max(0, base - elapsed);
}

/** "3:00", "12:34", "1:05:09"; under ten seconds it shows tenths: "0:09.4". */
export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const tenths = Math.floor(clamped / 100);
    return `0:0${Math.floor(tenths / 10)}.${tenths % 10}`;
  }
  const total = Math.ceil(clamped / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Whole seconds left until `deadline` (a serverTime), for a countdown; never negative. */
export const secondsUntil = (
  deadline: number,
  clientNowMs: number,
  offsetMs: number
): number =>
  Math.max(0, Math.ceil((deadline - (clientNowMs + offsetMs)) / 1000));
