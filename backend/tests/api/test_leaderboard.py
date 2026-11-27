"""GET /leaderboard on the real Postgres repositories: the query is what needs proving."""

import random

import pytest
from fastapi.testclient import TestClient

from pawnup.adapters.db.models import RatingRow
from pawnup.adapters.db.repositories import (
    SqlGameRepository,
    SqlRatingRepository,
    SqlUserRepository,
)
from pawnup.main import create_app
from pawnup.runtime import build_runtime
from tests.fakes import FakeTimeSource


@pytest.fixture
def api(sessions):
    users = SqlUserRepository(sessions)
    runtime = build_runtime(
        users, SqlGameRepository(sessions), SqlRatingRepository(sessions),
        FakeTimeSource(1_000_000), random.Random(),
    )  # fmt: skip

    class Api:
        def __init__(self):
            self.users = users
            self.runtime = runtime
            self.sessions = sessions
            self.client = None

        def rate(self, name, category, rating, deviation=60.0, games=5):
            user = users.get_by_username(name) or users.add(name, "h")
            with sessions.begin() as session:
                session.add(RatingRow(
                    user_id=user.id, category=category, rating=rating,
                    rating_deviation=deviation, games_count=games,
                ))  # fmt: skip
            return user

    api = Api()
    with TestClient(create_app(runtime, ticker=False)) as client:  # runs the app's startup
        api.client = client
        yield api


def board(api, category):
    response = api.client.get("/leaderboard", params={"category": category})
    assert response.status_code == 200
    return response.json()["entries"]


def test_the_best_rating_comes_first_with_its_rank(api):
    api.rate("low", "blitz", 1400)
    api.rate("top", "blitz", 1800)
    api.rate("mid", "blitz", 1600)
    entries = board(api, "blitz")
    assert [(e["rank"], e["username"], e["rating"]) for e in entries] == [
        (1, "top", 1800), (2, "mid", 1600), (3, "low", 1400),
    ]  # fmt: skip


def test_each_rating_category_has_its_own_board(api):
    api.rate("ana", "blitz", 1700)
    api.rate("bob", "bullet", 1500)
    assert [e["username"] for e in board(api, "blitz")] == ["ana"]
    assert [e["username"] for e in board(api, "bullet")] == ["bob"]
    assert board(api, "rapid") == [] and board(api, "classical") == []


def test_only_users_with_a_rated_game_in_the_category_appear(api):
    api.rate("played", "blitz", 1500, games=1)
    api.rate("never", "blitz", 1500, games=0)
    api.users.add("norating", "h")
    assert [e["username"] for e in board(api, "blitz")] == ["played"]


def test_provisional_players_are_listed_and_marked_not_hidden(api):
    api.rate("settled", "blitz", 1500, deviation=60)
    api.rate("newcomer", "blitz", 1600, deviation=290, games=1)
    by_name = {e["username"]: e for e in board(api, "blitz")}
    assert by_name["settled"]["provisional"] is False
    assert by_name["newcomer"]["provisional"] is True and by_name["newcomer"]["gamesCount"] == 1


def test_equal_ratings_are_ordered_by_games_then_name(api):
    api.rate("zed", "blitz", 1500, games=9)
    api.rate("amy", "blitz", 1500, games=2)
    api.rate("bea", "blitz", 1500, games=2)
    assert [e["username"] for e in board(api, "blitz")] == ["zed", "amy", "bea"]


def test_the_board_shows_at_most_fifty(api):
    for i in range(55):
        api.rate(f"u{i:02}", "blitz", 1000 + i)
    entries = board(api, "blitz")
    assert len(entries) == 50 and entries[0]["username"] == "u54" and entries[-1]["rank"] == 50


def test_an_unknown_category_is_rejected(api):
    assert api.client.get("/leaderboard", params={"category": "hyperbullet"}).status_code == 422
    assert api.client.get("/leaderboard").status_code == 422
