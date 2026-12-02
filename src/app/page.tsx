"use client";

import { AppIcon } from "@/components/icons";
import { useRedirect } from "@/hooks/useRedirect";
import { useSession } from "@/hooks/useSession";
import HeroBoard from "@/sections/landing/HeroBoard";
import NextLink from "next/link";
import { Suspense } from "react";
import { useRouter } from "@/hooks/useRouter";

/**
 * The landing page for logged-out visitors. Two kinds of visitor never see it:
 *  - old analysis links (/?gameId=, /?lichessGameId=) forward to /analysis;
 *  - anyone with a session (User or Guest) goes straight to the Lobby.
 * app/layout.tsx does both before first paint; the hooks below are the fallback.
 *
 * Layout: the hero only: headline and two actions on the left, the demo board on the right.
 */
/** Forwards old analysis links and signed-in visitors. Renders nothing, so it can load late. */
function LandingRedirect() {
  const router = useRouter();
  const { session, ready } = useSession();

  const isOldAnalysisLink =
    "gameId" in router.query || "lichessGameId" in router.query;
  useRedirect("/analysis", isOldAnalysisLink);
  useRedirect("/lobby", ready && !!session && !isOldAnalysisLink);
  return null;
}

export default function Landing() {
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-10 py-6 md:py-14 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <Suspense>
        <LandingRedirect />
      </Suspense>
      <section>
        <h1 className="pu-rise font-display text-5xl leading-[0.95] font-extrabold sm:text-6xl lg:text-7xl">
          Hang a queen.
          <br />
          <span className="text-accent">Figure out why.</span>
        </h1>
        <p className="pu-rise pu-d1 mt-6 max-w-md text-lg text-base-content/70">
          Play a live game against a real person, then let Stockfish walk you
          through every move you got wrong. Free, no ads, no account needed.
        </p>

        <div className="pu-rise pu-d2 mt-8 flex flex-wrap items-center gap-3">
          <NextLink href="/login" className="btn btn-primary btn-lg">
            Play online
            <AppIcon name="arrowRight" />
          </NextLink>
          <NextLink href="/computer" className="btn btn-outline btn-lg">
            Play the computer
          </NextLink>
        </div>
        <p className="mt-4 text-sm text-base-content/70">
          Already have a game to look at?{" "}
          <NextLink href="/analysis" className="link-accent">
            Analyze it
          </NextLink>
          . Not ready to sign up? You can play as a Guest.
        </p>
      </section>

      <div className="pu-enter pu-d3">
        <HeroBoard />
      </div>
    </div>
  );
}
