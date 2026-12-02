import type { MoveInfo } from "@/types/live";
import { useEffect, useRef } from "react";

interface Props {
  moves: MoveInfo[];
  /** "list": a scrolling table for the side panel; "strip": one scrolling line for phones */
  layout: "list" | "strip";
}

/** The Live Game's moves in SAN, with the newest scrolled into view. */
export default function MoveList({ moves, layout }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (layout === "strip") el.scrollLeft = el.scrollWidth;
    else el.scrollTop = el.scrollHeight;
  }, [moves.length, layout]);

  const rows: { number: number; white?: MoveInfo; black?: MoveInfo }[] = [];
  for (const move of moves) {
    const number = Math.ceil(move.ply / 2);
    if (move.ply % 2 === 1) rows.push({ number, white: move });
    else if (rows.at(-1)?.number === number) rows[rows.length - 1].black = move;
    else rows.push({ number, black: move });
  }
  const lastPly = moves.at(-1)?.ply;

  const cell = (move?: MoveInfo) => (
    <span
      aria-current={move?.ply === lastPly ? "true" : undefined}
      className={`rounded-field px-1.5 py-0.5 ${
        move?.ply === lastPly ? "font-bold text-accent" : "font-medium"
      }`}
    >
      {move?.san ?? ""}
    </span>
  );

  if (rows.length === 0)
    return <p className="py-2 text-sm text-base-content/70">No moves yet.</p>;

  if (layout === "strip")
    return (
      <div
        ref={ref}
        role="list"
        aria-label="Moves"
        className="flex gap-3 overflow-x-auto py-2 text-sm whitespace-nowrap"
      >
        {rows.map((row) => (
          <div role="listitem" key={row.number} className="flex-none">
            <span className="mr-1 text-base-content/70">{row.number}.</span>
            {cell(row.white)}
            {cell(row.black)}
          </div>
        ))}
      </div>
    );

  return (
    <div
      ref={ref}
      role="table"
      aria-label="Moves"
      className="max-h-80 overflow-y-auto text-sm"
    >
      {rows.map((row) => (
        <div
          role="row"
          key={row.number}
          className="grid grid-cols-[2.5rem_1fr_1fr] items-center py-0.5"
        >
          <div role="cell" className="text-base-content/70">
            {row.number}.
          </div>
          <div role="cell">{cell(row.white)}</div>
          <div role="cell">{cell(row.black)}</div>
        </div>
      ))}
    </div>
  );
}
