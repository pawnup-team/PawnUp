"use client";

import { Icon } from "@iconify/react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { useMemo, useState } from "react";
import LoadGameButton from "@/sections/loadGame/loadGameButton";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useRouter } from "@/hooks/useRouter";
import PageHeader from "@/components/PageHeader";
import { Game } from "@/types/game";

const label = (p: Game["white"]) =>
  `${p.name ?? "Unknown"} (${p.rating ?? "?"})`;

/** The empty state: says what the page is for and how to fill it. */
function NoGames() {
  return (
    <div className="pu-card flex flex-col items-center gap-1 px-4 py-14 text-center">
      <p className="text-lg font-bold">No games saved yet</p>
      <p className="text-base-content/70">
        Use Add game to add one, then analyze it here.
      </p>
    </div>
  );
}

export default function GameDatabase() {
  const { games, deleteGame } = useGameDatabase(true);
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>([
    { id: "date", desc: true },
  ]);

  // columns marked `hide` are dropped on small screens by CSS (see className below)
  const columns = useMemo<ColumnDef<Game>[]>(
    () => [
      { accessorKey: "event", header: "Event", meta: { hide: "sm" } },
      { accessorKey: "site", header: "Site", meta: { hide: "lg" } },
      { accessorKey: "date", header: "Date" },
      { accessorKey: "round", header: "Round", meta: { hide: "lg" } },
      {
        id: "white",
        header: "White",
        accessorFn: (g) => label(g.white),
      },
      { accessorKey: "result", header: "Result" },
      {
        id: "black",
        header: "Black",
        accessorFn: (g) => label(g.black),
      },
      {
        id: "eval",
        header: "Analyzed",
        accessorFn: (g) => !!g.eval,
        cell: ({ getValue }) => (getValue() ? "Yes" : "No"),
        meta: { hide: "sm" },
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const game = row.original;
          return (
            <div className="flex justify-end gap-1">
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square"
                aria-label="Open Evaluation"
                onClick={() =>
                  router.push({
                    pathname: "/analysis",
                    query: { gameId: game.id },
                  })
                }
              >
                <Icon icon="streamline:magnifying-glass-solid" width="18px" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square"
                aria-label="Copy pgn"
                onClick={() => navigator.clipboard?.writeText?.(game.pgn)}
              >
                <Icon icon="ri:clipboard-line" width="18px" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square text-error"
                aria-label="Delete"
                onClick={() => deleteGame(game.id)}
              >
                <Icon icon="mdi:delete-outline" width="18px" />
              </button>
            </div>
          );
        },
      },
    ],
    [router, deleteGame]
  );

  const table = useReactTable({
    data: games,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const hideClass = (hide?: "sm" | "lg") =>
    hide === "sm"
      ? "hidden sm:table-cell"
      : hide === "lg"
        ? "hidden lg:table-cell"
        : "";

  return (
    <div className="pu-enter mx-auto max-w-6xl">
      <PageHeader
        title="Game Database"
        subtitle={`You have ${games.length} game${games.length !== 1 ? "s" : ""} saved in this browser.`}
      >
        <LoadGameButton />
      </PageHeader>

      {games.length === 0 ? (
        <NoGames />
      ) : (
        <div className="overflow-x-auto">
          <table className="pu-table" aria-label="Games list">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={hideClass(
                          header.column.columnDef.meta?.hide
                        )}
                        aria-sort={
                          sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : undefined
                        }
                      >
                        {header.column.getCanSort() ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 uppercase hover:text-base-content"
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                            <span aria-hidden>
                              {sorted === "asc"
                                ? "↑"
                                : sorted === "desc"
                                  ? "↓"
                                  : ""}
                            </span>
                          </button>
                        ) : (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={hideClass(cell.column.columnDef.meta?.hide)}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
