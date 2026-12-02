"use client";

import Panel from "@/components/Panel";
import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { ApiError, fetchProfile, type Profile } from "@/lib/api";
import { formatDelta, formatRating } from "@/lib/ratings";
import { describeTermination, Result, Termination } from "@/lib/termination";
import {
  CATEGORY_LABELS,
  RatingCategory,
  describeTimeControl,
} from "@/lib/timeControls";
import NextLink from "next/link";
import { useRouter } from "@/hooks/useRouter";
import { useEffect, useState } from "react";

type State =
  | { state: "loading"; slow: boolean }
  | { state: "not_found" }
  | { state: "error" }
  | { state: "ready"; profile: Profile };

const SLOW_MS = 2500;

const dateOf = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

/** A registered user's page: Ratings per category, their record and their latest games. */
export default function ProfilePage() {
  const router = useRouter();
  const username = typeof router.query.u === "string" ? router.query.u : null;
  const [view, setView] = useState<State>({ state: "loading", slow: false });

  useEffect(() => {
    if (!router.isReady) return;
    if (!username) {
      setView({ state: "not_found" });
      return;
    }
    let stale = false;
    setView({ state: "loading", slow: false });
    // the free host may be asleep: after a moment say so instead of just spinning
    const slow = setTimeout(
      () => !stale && setView({ state: "loading", slow: true }),
      SLOW_MS
    );
    fetchProfile(username)
      .then((profile) => !stale && setView({ state: "ready", profile }))
      .catch(
        (e) =>
          !stale &&
          setView(
            e instanceof ApiError && e.status === 404
              ? { state: "not_found" }
              : { state: "error" }
          )
      )
      .finally(() => clearTimeout(slow));
    return () => {
      stale = true;
      clearTimeout(slow);
    };
  }, [router.isReady, username]);

  return (
    <div className="mx-auto max-w-3xl sm:py-4">
      <PageTitle title={`${username ?? "Profile"} · ${BRAND_NAME}`} />

      {view.state === "loading" && (
        <div aria-busy="true" className="flex flex-col gap-3">
          {view.slow && (
            <div role="status" className="alert alert-soft alert-info">
              Waking the server. The free host sleeps when idle and can take up
              to a minute to start.
            </div>
          )}
          <div className="skeleton h-14 w-1/2" />
          <div className="skeleton h-28 w-full" />
          <div className="skeleton h-48 w-full" />
        </div>
      )}

      {view.state === "error" && (
        <div role="alert" className="alert alert-soft alert-error">
          Could not load this profile. Try again in a moment.
        </div>
      )}

      {view.state === "not_found" && (
        <Panel enter className="p-8">
          <h1 className="mb-2 text-3xl font-extrabold">
            {username ? `No user named “${username}”` : "No user named"}
          </h1>
          <p className="mb-4 text-base-content/70">Guests have no profile.</p>
          <NextLink href="/leaderboard" className="btn btn-outline">
            See the Leaderboard
          </NextLink>
        </Panel>
      )}

      {view.state === "ready" && <ProfileView profile={view.profile} />}
    </div>
  );
}

function ProfileView({ profile }: { profile: Profile }) {
  const { username, joinedAt, ratings, record, recentGames } = profile;
  const byCategory = new Map(ratings.map((r) => [r.category, r]));
  return (
    <div className="flex flex-col gap-6">
      <div className="pu-enter flex items-center gap-4 sm:gap-5">
        <div
          aria-hidden
          className="grid size-16 shrink-0 place-items-center rounded-full bg-primary font-display text-3xl font-extrabold text-primary-content sm:size-20 sm:text-4xl"
        >
          {username[0]?.toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold break-words sm:text-4xl">
            {username}
          </h1>
          <p className="text-base-content/70">Joined {dateOf(joinedAt)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="badge badge-soft">{record.wins} won</span>
            <span className="badge badge-soft">{record.losses} lost</span>
            <span className="badge badge-soft">{record.draws} drawn</span>
          </div>
        </div>
      </div>

      <section
        aria-label="Ratings"
        className="pu-stagger grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {Object.values(RatingCategory).map((category) => {
          const rating = byCategory.get(category);
          return (
            <Panel key={category} highlight={!!rating} className="p-4 sm:p-4">
              <p className="text-sm text-base-content/70">
                {CATEGORY_LABELS[category]}
              </p>
              <p
                className={`tabular font-display text-2xl leading-tight font-extrabold ${
                  rating ? "text-accent" : "text-base-content/40"
                }`}
              >
                {rating ? formatRating(rating.rating, rating.provisional) : "—"}
              </p>
              <p className="text-sm text-base-content/70">
                {rating
                  ? `${rating.gamesCount} rated ${rating.gamesCount === 1 ? "game" : "games"}`
                  : "Unrated"}
              </p>
            </Panel>
          );
        })}
      </section>

      <section aria-labelledby="recent-games">
        <h2 id="recent-games" className="mb-3 text-xl font-bold">
          Recent games
        </h2>
        {recentGames.length === 0 ? (
          <p className="text-base-content/70">No finished games yet.</p>
        ) : (
          <ul className="pu-stagger flex flex-col gap-2">
            {recentGames.map((game) => (
              <GameRow key={game.gameId} game={game} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function GameRow({ game }: { game: Profile["recentGames"][number] }) {
  const won =
    (game.result === Result.WhiteWins && game.color === "w") ||
    (game.result === Result.BlackWins && game.color === "b");
  const outcome = game.result === Result.Draw ? "Draw" : won ? "Won" : "Lost";
  const how = describeTermination(
    {
      result: game.result as Result,
      termination: game.termination as Termination,
    },
    { white: "White", black: "Black" }
  );
  return (
    <li>
      <NextLink
        href={`/analysis?liveGameId=${encodeURIComponent(game.gameId)}${
          game.color === "b" ? "&orientation=black" : ""
        }`}
        className="pu-row grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3"
      >
        <span className={`font-bold ${won ? "text-accent" : ""}`}>
          {outcome}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">vs {game.opponent}</p>
          <p className="text-sm text-base-content/70">
            {game.timeControl} ({describeTimeControl(game.timeControl)}) · {how}{" "}
            · {dateOf(game.finishedAt)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="badge badge-outline badge-sm">
            {game.rated ? "Rated" : "Casual"}
          </span>
          {game.ratingBefore !== null && game.ratingAfter !== null && (
            <span className="tabular text-sm text-base-content/70">
              {formatDelta(game.ratingBefore, game.ratingAfter)}
            </span>
          )}
        </div>
      </NextLink>
    </li>
  );
}
