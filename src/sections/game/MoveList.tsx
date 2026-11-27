import type { MoveInfo } from "@/types/live";
import { Box, Typography } from "@mui/material";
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
    <Box
      component="span"
      aria-current={move?.ply === lastPly ? "true" : undefined}
      sx={{
        px: 0.75,
        py: 0.25,
        borderRadius: 0.75,
        fontWeight: move?.ply === lastPly ? 700 : 500,
        bgcolor: move?.ply === lastPly ? "secondary.main" : "transparent",
      }}
    >
      {move?.san ?? ""}
    </Box>
  );

  if (rows.length === 0)
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
        No moves yet.
      </Typography>
    );

  if (layout === "strip")
    return (
      <Box
        ref={ref}
        role="list"
        aria-label="Moves"
        sx={{
          display: "flex",
          gap: 1.5,
          overflowX: "auto",
          whiteSpace: "nowrap",
          py: 1,
          scrollbarWidth: "thin",
        }}
      >
        {rows.map((row) => (
          <Box
            role="listitem"
            key={row.number}
            sx={{ flex: "none", typography: "body2" }}
          >
            <Box component="span" color="text.secondary" sx={{ mr: 0.5 }}>
              {row.number}.
            </Box>
            {cell(row.white)}
            {cell(row.black)}
          </Box>
        ))}
      </Box>
    );

  return (
    <Box
      ref={ref}
      role="table"
      aria-label="Moves"
      sx={{ maxHeight: 320, overflowY: "auto", typography: "body2" }}
    >
      {rows.map((row) => (
        <Box
          role="row"
          key={row.number}
          sx={{
            display: "grid",
            gridTemplateColumns: "2.5rem 1fr 1fr",
            alignItems: "center",
            py: 0.25,
          }}
        >
          <Box role="cell" color="text.secondary">
            {row.number}.
          </Box>
          <Box role="cell">{cell(row.white)}</Box>
          <Box role="cell">{cell(row.black)}</Box>
        </Box>
      ))}
    </Box>
  );
}
