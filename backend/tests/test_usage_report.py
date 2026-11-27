"""The usage report script, run against the local test database."""

import importlib.util
import re
from pathlib import Path
from uuid import uuid4

import pytest

from pawnup.adapters.db.repositories import SqlGameRepository, SqlUserRepository
from pawnup.ports import GameRecord, ParticipantRef

_spec = importlib.util.spec_from_file_location(
    "usage_report", Path(__file__).resolve().parent.parent / "scripts" / "usage_report.py"
)
usage_report = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(usage_report)


@pytest.fixture
def populated(sessions, db_engine):
    users, games = SqlUserRepository(sessions), SqlGameRepository(sessions)
    ana, bob, cy, _dee = (
        ParticipantRef(user_id=users.add(n, "secret-hash").id) for n in ("Ana", "bob", "cy", "dee")
    )
    guest = ParticipantRef(guest_id="g-1")
    for white, black, rated in [(ana, bob, True), (ana, cy, False), (cy, guest, False)]:
        games.create(GameRecord(uuid4(), white, black, "3+0", rated, "startpos"))
    return db_engine


def test_the_report_counts_users_games_and_outside_players(populated):
    text = usage_report.report(populated, {"ana", "bob"})  # team names are case-insensitive
    assert "Registered users: 4" in text
    assert "Games: 3" in text
    assert "Rated: 1   Casual: 2" in text
    assert "With a Guest: 1   Between two registered users: 2" in text
    assert "Distinct registered users who played at least one game: 3" in text
    assert "of them not team accounts: 1" in text  # cy; dee never played


def test_the_report_prints_counts_and_dates_only(populated):
    text = usage_report.report(populated, {"ana"})
    for private in ("secret-hash", "g-1", "@", "Ana", "bob", "cy", "dee"):
        assert re.search(rf"\b{re.escape(private)}\b", text) is None, private


def test_without_team_names_the_outside_count_is_left_out(populated):
    assert "outside count is not shown" in usage_report.report(populated, set())
