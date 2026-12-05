# PawnUp

A web chess app: play other people with server-enforced moves and clocks, or play Stockfish and analyse games in your browser.

**Live URL:** https://pawn-up.vercel.app

## Outside use

As of 5 Dec 2026:

- Registered users: 12 (10 outside the team)
- Outside users who played at least one game: 3
- Games: 11 (3 rated; 4 between two registered Users)
- Feedback form responses: 6, average overall rating 4.0 out of 5
  (Google Form; the response log is available to the examiner on request)

The user and game counts come from `backend/scripts/usage_report.py`,
run read-only against the production database with the team's usernames
given at run time; it prints counts and dates, no personal data.

Limitation: Guests have no account, so a Guest's games are counted as
games but the person behind them cannot be counted or told apart from
the team.

## Run it locally

Needs Git and Docker Desktop (running). Three commands:

```powershell
git clone https://github.com/pawnup-team/PawnUp.git
cd PawnUp
docker compose up --build
```

Then open http://localhost:3000 (the API is on http://localhost:8000). The first build takes a few minutes; it starts Postgres, the backend (which runs the migrations first) and the frontend, with local-only defaults, so no file needs copying. Stop with Ctrl+C; `docker compose down -v` also deletes the local database.

### Without Docker for the app (for development)

Needs Docker Desktop (for the database only), Python 3.12 and Node 22. In the repo root, in PowerShell:

```powershell
copy backend\.env.example backend\.env
docker compose up -d --wait db
cd backend; python -m venv .venv; .venv\Scripts\pip install -r requirements.txt; .venv\Scripts\alembic upgrade head; .venv\Scripts\uvicorn pawnup.main:app
```

Then, in a second terminal in the repo root:

```powershell
npm ci; npm run dev
```

Open http://localhost:3000. The database is published on port 5433 so it does not clash with a Postgres already on 5432. To change the local passwords, edit `backend/.env` and set the same `POSTGRES_PASSWORD` in your environment for `docker compose`.

### Search and sharing (SEO)

Each page's title, description and canonical link come from its route's `layout.tsx` (`pageMetadata` in `src/lib/seo.ts`); sign-in, password, Live Game, Challenge, Profile and Saved games pages are `noindex`. The landing, Lobby, Computer, Analysis and Leaderboard pages have a share image in the site's colours (`opengraph-image.tsx`, drawn by `src/lib/ogImage.tsx`). `public/robots.txt` and `public/manifest.webmanifest` are static; after `npm run build`, `scripts/seo.mjs` writes `out/sitemap.xml` and adds its line to `robots.txt`. Set `NEXT_PUBLIC_SITE_URL` (the public address, no trailing slash) at build time, or canonical links, share images and the sitemap point at localhost or are skipped.

## Tests

```powershell
# backend (needs the database container for the repository and auth tests)
cd backend; .venv\Scripts\ruff check .; .venv\Scripts\pytest
# frontend
npm run lint; npm test; npm run build   # build also writes the sitemap
```

CI runs the same checks on every push (`.github/workflows/ci.yml`).

Usage report (read-only counts and dates, no personal data); paste the Neon connection string when asked, never type it inline: `$env:DATABASE_URL = Read-Host "Paste the Neon connection string"; $env:TEAM_USERNAMES = "name1,name2"; cd backend; .venv\Scripts\python scripts\usage_report.py`.

Password reset for a User who forgot theirs and contacted us (email reset is not built): `$env:DATABASE_URL = Read-Host "Paste the Neon connection string"; cd backend; .venv\Scripts\python scripts\reset_password.py --username <their username>`. It asks you to type the username again, then prints a temporary password once; the User changes it from their account menu.

## Project structure

- `src/` – the Next.js 16 frontend (App Router, static export; styled with Tailwind CSS 4 and daisyUI 5, light and dark themes in `src/app/globals.css`; the shell is `src/sections/layout/`):
  - `/lobby` – create a Seek (Matchmaking) or a Challenge link to play a friend (`/challenge?id=`); `/game?id=` – a Live Game over the WebSocket (`src/lib/live/`: the WebSocket client, the game-state reducer, the Clock display);
  - `/leaderboard` and `/profile?u=` – Ratings per Rating Category, record and Recent games;
  - `/analysis`, `/computer`, `/database` – Engine Analysis, play against Stockfish, and the browser's Saved Games (inherited from Chesskit); `/play` only forwards to `/computer`;
  - `/` – the landing page for logged-out visitors (a board replaying Morphy's Opera Game); anyone with a session goes straight to `/lobby`.
- `backend/pawnup/domain/` – the rules, pure: Moves and Terminations, the Clock, Matchmaking and the Rating Window, Challenges, Rating Eligibility and Glicko-2. It imports only the standard library and python-chess, and owns its own ports (the `TimeSource` the Clock reads lives in `domain/clock.py`); `backend/tests/domain/test_domain_is_pure.py` enforces it.
- `backend/pawnup/services/` – the use cases: `GameService` (Live Games, Clocks, Abandonment, rebuild after a restart), Matchmaking, `ChallengeService` and `RatingService` (applies Glicko-2 once per Rated Game). Live Games, Seeks and Challenges are kept in memory, so the backend runs as ONE server instance.
- `backend/pawnup/adapters/` – the edges: the WebSocket hub and message contract (`ws`), REST (`api`: auth, games, leaderboard, users, challenges), auth tokens (`auth`), Postgres repositories (`db`). `ports.py` holds the repository interfaces they implement; `runtime.py` wires everything together.
- `backend/migrations/` – Alembic migrations. `shared/fixtures/` – test data used by both backend and frontend tests. `scripts/check_citations.py` – fails CI if a code citation in the docs stops matching.
- `UBIQUITOUS_LANGUAGE.md` – the project's vocabulary; `DESIGN.md` – the five rules, three design decisions, the boundary and AI use; `TESTING.md` – which tests pin each rule.

## Licence and credit

AGPL-3.0-only, see `LICENSE` and `NOTICE.md`. PawnUp is a fork of [Chesskit](https://github.com/GuillaumeSD/Chesskit) by GuillaumeSD (AGPL-3.0). Code: https://github.com/pawnup-team/PawnUp
