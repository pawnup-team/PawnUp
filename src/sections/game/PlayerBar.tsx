import { formatClock } from "@/lib/live/clock";
import { sideColors } from "@/theme/tokens";
import NextLink from "next/link";

interface Props {
  name: string;
  /** "White" / "Black" */
  colorLabel: string;
  clockMs: number;
  /** this side's Clock is counting down right now */
  running: boolean;
  isYou?: boolean;
  /** the registered user's username, to link their name to their profile; null for a Guest */
  profile?: string | null;
}

/** One side of the game: who, which color, and their Clock. The Clock is drawn, never decided, here. */
export default function PlayerBar({
  name,
  colorLabel,
  clockMs,
  running,
  isYou,
  profile,
}: Props) {
  const low = clockMs < 10_000;
  const isWhite = colorLabel === "White";
  return (
    <div
      // the side to move gets an accent edge; the other side stays a quiet surface
      className={`my-1.5 flex min-h-14 items-center gap-3 rounded-box bg-base-100 px-2 py-1.5 ring-2 transition-shadow ${
        running ? "ring-primary" : "ring-transparent"
      }`}
    >
      <div
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-base-300 font-bold"
        style={{
          backgroundColor: isWhite ? sideColors.white : sideColors.black,
          color: isWhite ? sideColors.black : sideColors.white,
        }}
      >
        {name[0]?.toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {profile ? (
            <NextLink
              href={`/profile?u=${encodeURIComponent(profile)}`}
              className="hover:underline"
            >
              {name}
            </NextLink>
          ) : (
            name
          )}
          {isYou ? " (you)" : ""}
        </p>
        <p className="text-xs text-base-content/70">{colorLabel}</p>
      </div>
      <div
        className={`tabular min-w-24 rounded-field px-3 py-2 text-center font-display text-xl leading-none font-extrabold transition-colors ${
          running ? "bg-base-200 opacity-100" : "bg-transparent opacity-70"
        } ${low && running ? "text-error pu-pulse" : ""}`}
        aria-label={`${colorLabel} clock`}
      >
        {formatClock(clockMs)}
      </div>
    </div>
  );
}
