"""The team reset script, run against the local test database."""

import importlib.util
from pathlib import Path

import pytest

from pawnup.adapters.auth.security import hash_password, verify_password
from pawnup.adapters.db.repositories import SqlUserRepository
from pawnup.config import get_settings, normalise_db_url

_spec = importlib.util.spec_from_file_location(
    "reset_password", Path(__file__).resolve().parent.parent / "scripts" / "reset_password.py"
)
reset_password = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(reset_password)


@pytest.fixture
def users(sessions):
    repo = SqlUserRepository(sessions)
    repo.add("Ana", hash_password("ana-old-password"))
    repo.add("Bob", hash_password("bob-old-password"))
    return repo


def test_a_reset_gives_a_temporary_password_that_logs_in_and_ends_the_old_one(users):
    temporary = reset_password.reset(users, "ana", "ANA")  # case-insensitive, like login
    ana = users.get_by_username("Ana")
    assert verify_password(temporary, ana.password_hash)
    assert not verify_password("ana-old-password", ana.password_hash)


def test_a_reset_changes_only_that_users_row(users):
    before = users.get_by_username("Bob")
    reset_password.reset(users, "Ana", "Ana")
    after = users.get_by_username("Bob")
    assert after == before and verify_password("bob-old-password", after.password_hash)


def test_the_temporary_password_is_long_random_and_new_each_time(users):
    first = reset_password.reset(users, "Ana", "Ana")
    second = reset_password.reset(users, "Ana", "Ana")
    assert len(first) >= 16 and first != second


def test_an_unknown_user_is_refused_clearly(users):
    with pytest.raises(reset_password.ResetRefused, match="no user named 'nobody'"):
        reset_password.reset(users, "nobody", "nobody")


def test_a_mistyped_confirmation_changes_nothing(users):
    before = users.get_by_username("Ana")
    with pytest.raises(reset_password.ResetRefused, match="does not match"):
        reset_password.reset(users, "Ana", "Anna")
    assert users.get_by_username("Ana") == before


def test_main_prints_the_temporary_password_once_and_never_the_url_or_a_hash(
    users, monkeypatch, capsys
):
    url = normalise_db_url(get_settings().test_database_url)
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setattr("sys.argv", ["reset_password.py", "--username", "Ana"])
    monkeypatch.setattr("builtins.input", lambda prompt="": "Ana")
    assert reset_password.main() == 0
    out = capsys.readouterr().out
    temporary = out.strip().split(": ")[-1]
    assert out.count(temporary) == 1
    assert verify_password(temporary, users.get_by_username("Ana").password_hash)
    assert url not in out and "argon2" not in out and "@" not in out


def test_main_without_database_url_says_so_and_changes_nothing(monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setattr("sys.argv", ["reset_password.py", "--username", "Ana"])
    assert reset_password.main() == 1
    assert "Set DATABASE_URL" in capsys.readouterr().out
