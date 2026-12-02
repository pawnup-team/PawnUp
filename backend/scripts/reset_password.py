"""Team-assisted password reset: for a User who forgot their password and contacted us.

    $env:DATABASE_URL = Read-Host "Paste the Neon connection string"   # never typed inline
    python scripts/reset_password.py --username ana

It asks you to type the username again, sets a random temporary password for that ONE User (one
transaction, one row) and prints it ONCE. Tell the User to change it from their account menu.
The connection string and password hashes are never printed.
"""

import argparse
import os
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pawnup.adapters.auth.security import hash_password
from pawnup.adapters.db.repositories import SqlUserRepository
from pawnup.adapters.db.session import make_engine, make_session_factory
from pawnup.ports import UserRepository

TEMP_PASSWORD_BYTES = 12  # token_urlsafe(12): 16 characters, 96 random bits


class ResetRefused(Exception):
    pass


def reset(users: UserRepository, username: str, confirmation: str) -> str:
    """Set and return a temporary password for `username`, if `confirmation` repeats it."""
    user = users.get_by_username(username)
    if user is None:
        raise ResetRefused(f"There is no user named {username!r}. Nothing was changed.")
    if confirmation.strip().lower() != user.username.lower():
        raise ResetRefused("The username you typed does not match. Nothing was changed.")
    temporary = secrets.token_urlsafe(TEMP_PASSWORD_BYTES)
    users.set_password(user.id, hash_password(temporary))
    return temporary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--username", required=True)
    args = parser.parse_args()
    url = os.environ.get("DATABASE_URL")
    if not url:
        print("Set DATABASE_URL first (it is read from the environment and never printed).")
        return 1
    users = SqlUserRepository(make_session_factory(make_engine(url)))
    try:
        temporary = reset(
            users, args.username, input(f"Type the username again ({args.username}): ")
        )
    except ResetRefused as refused:
        print(refused)
        return 1
    print(f"Temporary password for {args.username} (shown once): {temporary}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
