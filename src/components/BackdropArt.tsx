import type { ReactNode } from "react";

/**
 * The page's backdrop: a few large chess-piece silhouettes in the accent colour at a whisper of
 * opacity, cropped by the screen edges. One style only (solid, no outlines, no dots), static,
 * click-through and hidden from assistive technology. It is a fixed sibling of the page, never
 * an ancestor of a board.
 */
export const PIECES: Record<string, ReactNode> = {
  pawn: (
    <>
      <circle cx="50" cy="26" r="13" />
      <path d="M39 44h22l-3 7c9 6 14 16 14 28H28c0-12 5-22 14-28z" />
      <rect x="22" y="80" width="56" height="10" rx="5" />
    </>
  ),
  rook: (
    <>
      <path d="M26 12h12v9h8v-9h8v9h8v-9h12v26l-9 8v24l9 9H26l9-9V46l-9-8z" />
      <rect x="22" y="80" width="56" height="10" rx="5" />
    </>
  ),
  bishop: (
    <>
      <path d="M50 8c5 0 8 3 8 7 0 2-1 4-3 6 11 8 18 19 18 31 0 6-3 11-8 14H35c-5-3-8-8-8-14 0-12 7-23 18-31-2-2-3-4-3-6 0-4 3-7 8-7z" />
      <rect x="22" y="80" width="56" height="10" rx="5" />
    </>
  ),
  knight: (
    <>
      <path d="M26 80c1-22 6-34 17-46-7 2-13 6-18 13l-8-6C25 24 37 12 55 10c19-2 31 13 31 36v34z" />
      <rect x="22" y="80" width="62" height="10" rx="5" />
    </>
  ),
  queen: (
    <>
      <path d="M20 30l12 28 9-32 9 32 9-32 9 32 12-28-5 46H25z" />
      <rect x="22" y="80" width="56" height="10" rx="5" />
    </>
  ),
};

// where each piece sits: [kind, size, position classes, rotation]
const LAYOUT: [keyof typeof PIECES, string, string, number][] = [
  ["knight", "w-72", "-left-16 top-24", -12],
  ["rook", "w-56", "-right-10 top-[18%]", 9],
  ["queen", "w-80", "-left-24 top-[62%]", 6],
  ["pawn", "w-44", "right-[8%] top-[55%]", -8],
  ["bishop", "w-64", "-right-20 bottom-[-4%]", 14],
];

export default function BackdropArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden text-primary opacity-[0.07]"
    >
      {LAYOUT.map(([kind, size, pos, rotate]) => (
        <svg
          key={`${kind}-${pos}`}
          viewBox="0 0 100 100"
          fill="currentColor"
          className={`absolute ${size} ${pos}`}
          style={{ transform: `rotate(${rotate}deg)` }}
        >
          {PIECES[kind]}
        </svg>
      ))}
    </div>
  );
}
