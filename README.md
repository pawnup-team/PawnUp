# PawnUp

A web chess app: play other people with server-enforced moves and clocks, or play Stockfish and analyse games in your browser.

**Live URL:** https://pawn-up.vercel.app

## Run it locally (Windows)

Needs Docker Desktop (running), Python 3.12 and Node 22. In the repo root, in PowerShell:

```powershell
copy backend\.env.example backend\.env
docker compose up -d --wait db
cd backend; python -m venv .venv; .venv\Scripts\pip install -r requirements.txt; .venv\Scripts\alembic upgrade head; .venv\Scripts\uvicorn pawnup.main:app
```

Then, in a second terminal in the repo root:

```powershell
npm ci; npm run dev
```

Open http://localhost:3000 (API on http://localhost:8000). The database is published on port 5433 so it does not clash with a Postgres already on 5432. Edit `backend/.env` to change the passwords.

## Tests

```powershell
# backend (needs the database container for the repository and auth tests)
cd backend; .venv\Scripts\ruff check .; .venv\Scripts\pytest
# frontend
npm run lint; npm test; npm run build
```

CI runs the same checks on every push (`.github/workflows/ci.yml`).

Usage report (read-only counts and dates, no personal data): `$env:DATABASE_URL="<url>"; $env:TEAM_USERNAMES="name1,name2"; cd backend; .venv\Scripts\python scripts\usage_report.py`.

## Project structure

- `src/` – Next.js 16 frontend (Pages Router, static export): analysis, play vs Stockfish, login.
- `backend/pawnup/domain/` – pure chess rules, clocks, matchmaking, ratings eligibility. Imports only the standard library and python-chess; a test enforces it.
- `backend/pawnup/adapters/` – the edges: HTTP (`api`), auth, Postgres (`db`). `ports.py` holds the interfaces they implement.
- `backend/migrations/` – Alembic migrations. `shared/fixtures/` – test data used by both backend and frontend tests.
- `UBIQUITOUS_LANGUAGE.md` – the project's vocabulary.

## Licence and credit

AGPL-3.0-only, see `LICENSE` and `NOTICE.md`. PawnUp is a fork of [Chesskit](https://github.com/GuillaumeSD/Chesskit) by GuillaumeSD (AGPL-3.0). Source: https://github.com/pawnup-team/PawnUp
