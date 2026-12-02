"use client";

import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import Tabs from "@/components/Tabs";
import { fetchLeaderboard, type LeaderboardRow } from "@/lib/api";
import { formatRating } from "@/lib/ratings";
import { CATEGORY_LABELS, RatingCategory } from "@/lib/timeControls";
import NextLink from "next/link";
import { useEffect, useState } from "react";

const CATEGORIES = Object.values(RatingCategory);
const SLOW_MS = 2500;

type Board =
  | { state: "loading"; slow: boolean }
  | { state: "error" }
  | { state: "ready"; rows: LeaderboardRow[] };

/**
 * The Leaderboard: the best Ratings in one Rating Category. Provisional Ratings are listed and
 * marked with "?" (few players yet: hiding them would leave the board empty).
 */
export default function Leaderboard() {
  const [category, setCategory] = useState<RatingCategory>(
    RatingCategory.Blitz
  );
  const [board, setBoard] = useState<Board>({ state: "loading", slow: false });

  useEffect(() => {
    let stale = false;
    setBoard({ state: "loading", slow: false });
    // the free host may be asleep: after a moment say so instead of just spinning
    const slow = setTimeout(
      () => !stale && setBoard({ state: "loading", slow: true }),
      SLOW_MS
    );
    fetchLeaderboard(category)
      .then(
        ({ entries }) => !stale && setBoard({ state: "ready", rows: entries })
      )
      .catch(() => !stale && setBoard({ state: "error" }))
      .finally(() => clearTimeout(slow));
    return () => {
      stale = true;
      clearTimeout(slow);
    };
  }, [category]);

  return (
    <div className="pu-enter mx-auto max-w-3xl sm:py-4">
      <PageHeader
        title="Leaderboard"
        subtitle="The top 50 players by rating in each category."
      />

      <Tabs
        value={category}
        onChange={setCategory}
        label="Rating Category"
        fill
        className="mb-5"
        items={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
      />

      {board.state === "loading" && (
        <div aria-busy="true" className="flex flex-col gap-2">
          {board.slow && (
            <div role="status" className="alert alert-soft alert-info mb-2">
              Waking the server. The free host sleeps when idle and can take up
              to a minute to start.
            </div>
          )}
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton h-12 w-full" />
          ))}
        </div>
      )}

      {board.state === "error" && (
        <div role="alert" className="alert alert-soft alert-error">
          Could not load the Leaderboard. Try again in a moment.
        </div>
      )}

      {board.state === "ready" && board.rows.length === 0 && (
        <Panel enter className="p-8">
          <h2 className="mb-1 text-xl font-bold">
            No rated {CATEGORY_LABELS[category]} games yet
          </h2>
          <p className="text-base-content/70">
            Play a rated game with an account to appear here.{" "}
            <NextLink href="/lobby" className="link-accent">
              Go to the Lobby
            </NextLink>
          </p>
        </Panel>
      )}

      {board.state === "ready" && board.rows.length > 0 && (
        <div className="pu-enter">
          <table
            className="pu-table"
            aria-label={`${CATEGORY_LABELS[category]} Leaderboard`}
          >
            <thead>
              <tr>
                <th className="w-16 text-center">Rank</th>
                <th>Player</th>
                <th className="num">Rating</th>
                <th className="num">Games</th>
              </tr>
            </thead>
            <tbody>
              {board.rows.map((row) => (
                <tr key={row.username}>
                  <td
                    className={`tabular text-center font-extrabold ${
                      row.rank <= 3 ? "text-accent" : "text-base-content/70"
                    }`}
                  >
                    {row.rank}
                  </td>
                  <td className="w-full max-w-0 truncate">
                    <NextLink
                      href={`/profile?u=${encodeURIComponent(row.username)}`}
                      className="font-semibold hover:underline"
                    >
                      {row.username}
                    </NextLink>
                  </td>
                  <td
                    className="num font-extrabold"
                    aria-label={
                      row.provisional
                        ? `${Math.round(row.rating)}, provisional`
                        : undefined
                    }
                  >
                    {formatRating(row.rating, row.provisional)}
                  </td>
                  <td className="num whitespace-nowrap text-base-content/70">
                    {row.gamesCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-base-content/70">
            A ? marks a Provisional Rating: the player has few games, so the
            number is still settling.
          </p>
        </div>
      )}
    </div>
  );
}
