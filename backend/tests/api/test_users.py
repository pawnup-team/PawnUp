"""GET /users/{username} on the real Postgres repositories."""

import random
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update

from pawnup.adapters.db.models import GameRow
from pawnup.adapters.db.profile import SqlProfileRepository
from pawnup.adapters.db.repositories import (
    SqlGameRepository,
    SqlRatingRepository,
    SqlUserRepository,
)
from pawnup.domain.termination import Result, Termination
from pawnup.main import create_app
from pawnup.ports import GameRecord, ParticipantRef
from pawnup.runtime import build_runtime
from pawnup.services.game_service import FinishedGame
from tests.fakes import FakeTimeSource

START = datetime(2026, 11, 20, 12, 0, tzinfo=UTC)


class World:
    def __init__(self, sessions, client, runtime):
        self.sessions, self.client, self.runtime = sessions, client, runtime
        self.users, self.games = SqlUserRepository(sessions), SqlGameRepository(sessions)
        self.clock = 0

    def user(self, name) -> ParticipantRef:
        return ParticipantRef(user_id=self.users.add(name, "h").id)

    def play(
        self, white, black, result=Result.WHITE_WINS, rated=False,
        termination=Termination.RESIGNATION, time_control="3+0",
    ) -> GameRecord:  # fmt: skip
        """A finished game; each one finished a minute after the one before."""
        record = GameRecord(uuid4(), white, black, time_control, rated, "startpos")
        self.games.create(record)
        self.games.finish(record.id, result, termination)
        self.clock += 1
        with self.sessions.begin() as session:
            session.execute(
                update(GameRow)
                .where(GameRow.id == record.id)
                .values(finished_at=START + timedelta(minutes=self.clock))
            )
        if rated:
            self.runtime.ratings.apply(
                FinishedGame(record.id, white, black, rated, time_control, result, termination)
            )
        return record

    def profile(self, username):
        return self.client.get(f"/users/{username}")


@pytest.fixture
def w(sessions):
    runtime = build_runtime(
        SqlUserRepository(sessions), SqlGameRepository(sessions), SqlRatingRepository(sessions),
        FakeTimeSource(1_000_000), random.Random(), SqlProfileRepository(sessions),
    )  # fmt: skip
    with TestClient(create_app(runtime, ticker=False)) as client:
        yield World(sessions, client, runtime)


def test_an_unknown_user_is_a_404(w):
    assert w.profile("nobody").status_code == 404


def test_a_guest_has_no_profile(w):
    assert w.profile("Guest").status_code == 404


def test_usernames_are_case_insensitive_and_keep_their_own_spelling(w):
    w.user("AnaMaria")
    for spelled in ("AnaMaria", "anamaria", "ANAMARIA"):
        body = w.profile(spelled).json()
        assert body["username"] == "AnaMaria"
    assert "joinedAt" in body


def test_a_new_user_has_an_empty_profile(w):
    w.user("ana")
    body = w.profile("ana").json()
    assert body["ratings"] == [] and body["recentGames"] == []
    assert body["record"] == {"wins": 0, "losses": 0, "draws": 0}


def test_wins_losses_and_draws_count_from_the_users_side(w):
    ana, bob = w.user("ana"), w.user("bob")
    w.play(ana, bob, Result.WHITE_WINS)  # ana wins as White
    w.play(bob, ana, Result.WHITE_WINS)  # ana loses as Black
    w.play(bob, ana, Result.BLACK_WINS)  # ana wins as Black
    w.play(ana, bob, Result.DRAW, termination=Termination.AGREEMENT)
    assert w.profile("ana").json()["record"] == {"wins": 2, "losses": 1, "draws": 1}
    assert w.profile("bob").json()["record"] == {"wins": 1, "losses": 2, "draws": 1}


def test_wins_and_losses_against_a_guest_count_on_either_side(w):
    ana, guest = w.user("ana"), ParticipantRef(guest_id="g-1")
    w.play(ana, guest, Result.WHITE_WINS)  # ana wins as White
    w.play(guest, ana, Result.BLACK_WINS)  # ana wins as Black: white_user_id is NULL here
    w.play(guest, ana, Result.WHITE_WINS)  # ana loses as Black
    w.play(ana, guest, Result.BLACK_WINS)  # ana loses as White
    assert w.profile("ana").json()["record"] == {"wins": 2, "losses": 2, "draws": 0}


def test_an_unfinished_game_is_not_counted_or_listed(w):
    ana, bob = w.user("ana"), w.user("bob")
    w.games.create(GameRecord(uuid4(), ana, bob, "3+0", False, "startpos"))  # still live
    body = w.profile("ana").json()
    assert body["recentGames"] == [] and body["record"]["wins"] == 0


def test_recent_games_are_newest_first_and_at_most_twenty(w):
    ana, bob = w.user("ana"), w.user("bob")
    ids = [str(w.play(ana, bob).id) for _ in range(23)]
    listed = [g["gameId"] for g in w.profile("ana").json()["recentGames"]]
    assert listed == ids[::-1][:20]


def test_a_game_row_describes_the_opponent_color_and_how_it_ended(w):
    ana, bob = w.user("ana"), w.user("bob")
    game = w.play(bob, ana, Result.BLACK_WINS, termination=Termination.TIMEOUT, time_control="5+3")
    row = w.profile("ana").json()["recentGames"][0]
    assert row | {"finishedAt": None} == {
        "gameId": str(game.id), "opponent": "bob", "opponentIsGuest": False, "color": "b",
        "timeControl": "5+3", "rated": False, "result": "0-1", "termination": "timeout",
        "ratingBefore": None, "ratingAfter": None, "finishedAt": None,
    }  # fmt: skip
    assert row["finishedAt"].startswith("2026-11-20")
    assert w.profile("bob").json()["recentGames"][0]["color"] == "w"


def test_a_guest_opponent_is_shown_as_Guest_and_is_not_a_link(w):
    ana = w.user("ana")
    w.play(ana, ParticipantRef(guest_id="g-1"))
    row = w.profile("ana").json()["recentGames"][0]
    assert (row["opponent"], row["opponentIsGuest"]) == ("Guest", True)


def test_a_rated_game_shows_the_users_own_rating_change_and_rating(w):
    ana, bob = w.user("ana"), w.user("bob")
    w.play(ana, bob, Result.WHITE_WINS, rated=True)
    a, b = w.profile("ana").json(), w.profile("bob").json()
    won, lost = a["recentGames"][0], b["recentGames"][0]
    assert won["rated"] and won["ratingBefore"] == 1500 and won["ratingAfter"] > 1500
    assert lost["ratingBefore"] == 1500 and lost["ratingAfter"] < 1500
    (rating,) = a["ratings"]
    assert rating["category"] == "blitz" and rating["gamesCount"] == 1
    assert rating["rating"] == won["ratingAfter"] and rating["provisional"] is True


def test_only_categories_with_rated_games_have_a_rating(w):
    ana, bob = w.user("ana"), w.user("bob")
    w.play(ana, bob, rated=True, time_control="1+0")
    w.play(ana, bob, rated=False, time_control="15+10")  # casual: no rapid rating
    assert [r["category"] for r in w.profile("ana").json()["ratings"]] == ["bullet"]
