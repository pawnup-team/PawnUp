"""Read-only usage report: counts and dates only, for the outside-use evidence.

    $env:DATABASE_URL = "<production url>"      # read from the environment, never printed
    $env:TEAM_USERNAMES = "ana,bob"             # or --team ana,bob; never committed
    python scripts/usage_report.py

It prints no usernames, emails, password hashes or tokens, only numbers and days.
"""

import argparse
import os
import sys
from pathlib import Path

from sqlalchemy import Engine, create_engine, text

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pawnup.config import normalise_db_url

_PLAYERS = (
    "SELECT white_user_id AS user_id FROM games WHERE white_user_id IS NOT NULL "
    "UNION SELECT black_user_id FROM games WHERE black_user_id IS NOT NULL"
)


def _rows(conn, sql: str, **params) -> list[tuple]:
    return [tuple(r) for r in conn.execute(text(sql), params)]


def _one(conn, sql: str, **params) -> int:
    return conn.execute(text(sql), params).scalar_one()


def report(engine: Engine, team: set[str]) -> str:
    out: list[str] = []
    with engine.connect() as conn:
        conn.execute(text("SET TRANSACTION READ ONLY"))
        out.append(f"Registered users: {_one(conn, 'SELECT count(*) FROM users')}")
        out.append("Users created per day:")
        for day, n in _rows(
            conn, "SELECT created_at::date, count(*) FROM users GROUP BY 1 ORDER BY 1"
        ):
            out.append(f"  {day}  {n}")

        out.append(f"\nGames: {_one(conn, 'SELECT count(*) FROM games')}")
        out.append("Games per day:")
        for day, n in _rows(
            conn, "SELECT started_at::date, count(*) FROM games GROUP BY 1 ORDER BY 1"
        ):
            out.append(f"  {day}  {n}")
        rated = _one(conn, "SELECT count(*) FROM games WHERE rated")
        out.append(
            f"Rated: {rated}   Casual: {_one(conn, 'SELECT count(*) FROM games WHERE NOT rated')}"
        )
        with_guest = _one(
            conn,
            "SELECT count(*) FROM games WHERE white_guest_id IS NOT NULL OR black_guest_id IS NOT NULL",
        )
        total = _one(conn, "SELECT count(*) FROM games")
        out.append(
            f"With a Guest: {with_guest}   Between two registered users: {total - with_guest}"
        )

        players = _one(conn, f"SELECT count(*) FROM ({_PLAYERS}) p")
        out.append(f"\nDistinct registered users who played at least one game: {players}")
        if team:
            outside = _one(
                conn,
                f"SELECT count(*) FROM ({_PLAYERS}) p JOIN users u ON u.id = p.user_id "
                "WHERE lower(u.username) <> ALL(:team)",
                team=sorted(team),
            )
            out.append(f"  of them not team accounts: {outside}")
        else:
            out.append("  (no team usernames given, so the outside count is not shown)")
    return "\n".join(out)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument(
        "--team",
        default=os.environ.get("TEAM_USERNAMES", ""),
        help="comma-separated team usernames",
    )
    args = parser.parse_args()
    url = os.environ.get("DATABASE_URL")
    if not url:
        print("Set DATABASE_URL first (it is read from the environment and never printed).")
        return 1
    team = {name.strip().lower() for name in args.team.split(",") if name.strip()}
    engine = create_engine(normalise_db_url(url))
    print(report(engine, team))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
