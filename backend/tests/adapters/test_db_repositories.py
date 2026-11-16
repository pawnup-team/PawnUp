from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError

from pawnup.adapters.db.models import RatingRow
from pawnup.adapters.db.repositories import (
    SqlGameRepository,
    SqlRatingRepository,
    SqlUserRepository,
)
from pawnup.domain.termination import Result, Termination
from pawnup.ports import GameRecord, MoveRecord, ParticipantRef, UsernameTaken

START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"


def new_game(white, black, rated=False):
    return GameRecord(uuid4(), white, black, "5+3", rated, START)


def test_user_roundtrip_is_case_insensitive(sessions):
    users = SqlUserRepository(sessions)
    ana = users.add("Ana", "hash")
    assert users.get_by_username("aNa").id == ana.id
    assert users.get(ana.id).username == "Ana"
    assert users.get_by_username("nobody") is None


def test_duplicate_username_ignoring_case_is_rejected(sessions):
    users = SqlUserRepository(sessions)
    users.add("Ana", "hash")
    with pytest.raises(UsernameTaken):
        users.add("ANA", "other")


def test_game_with_moves_roundtrips_in_ply_order(sessions):
    users, games = SqlUserRepository(sessions), SqlGameRepository(sessions)
    white = ParticipantRef(user_id=users.add("w", "h").id)
    game = new_game(white, ParticipantRef(guest_id="g-1"))
    games.create(game)
    games.append_move(game.id, MoveRecord(2, "e7e5", "e5", 299_000, 298_000))
    games.append_move(game.id, MoveRecord(1, "e2e4", "e4", 299_000, 300_000))
    stored = games.get(game.id)
    assert [m.uci for m in stored.moves] == ["e2e4", "e7e5"]
    assert stored.black == ParticipantRef(guest_id="g-1")
    assert stored.status == "live"


def test_finished_games_are_not_rebuilt_after_a_restart(sessions):
    games = SqlGameRepository(sessions)
    live, done = (
        new_game(ParticipantRef(guest_id="a"), ParticipantRef(guest_id="b")),
        new_game(ParticipantRef(guest_id="c"), ParticipantRef(guest_id="d")),
    )
    games.create(live)
    games.create(done)
    games.finish(done.id, Result.WHITE_WINS, Termination.RESIGNATION)
    assert [g.id for g in games.live_games()] == [live.id]
    assert games.get(done.id).result is Result.WHITE_WINS
    assert games.get(done.id).termination is Termination.RESIGNATION


def test_database_refuses_a_rated_game_with_a_guest(sessions):
    users, games = SqlUserRepository(sessions), SqlGameRepository(sessions)
    registered = ParticipantRef(user_id=users.add("w", "h").id)
    with pytest.raises(IntegrityError):
        games.create(new_game(registered, ParticipantRef(guest_id="g"), rated=True))


def test_a_move_that_ends_the_game_is_saved_with_its_ending_in_one_transaction(sessions):
    games = SqlGameRepository(sessions)
    game = new_game(ParticipantRef(guest_id="a"), ParticipantRef(guest_id="b"))
    games.create(game)
    ending = (Result.WHITE_WINS, Termination.CHECKMATE)
    games.append_move(game.id, MoveRecord(1, "d8h4", "Qh4#", 1, 1), ending)
    stored = games.get(game.id)
    assert stored.status == "finished" and len(stored.moves) == 1
    assert (stored.result, stored.termination) == ending


def test_the_same_ply_cannot_be_stored_twice(sessions):
    games = SqlGameRepository(sessions)
    game = new_game(ParticipantRef(guest_id="a"), ParticipantRef(guest_id="b"))
    games.create(game)
    games.append_move(game.id, MoveRecord(1, "e2e4", "e4", 1, 1))
    with pytest.raises(IntegrityError):
        games.append_move(game.id, MoveRecord(1, "d2d4", "d4", 1, 1))


def test_rating_is_read_per_category_and_missing_means_none(sessions):
    user = SqlUserRepository(sessions).add("ana", "h")
    with sessions() as session:
        session.add(RatingRow(user_id=user.id, category="blitz", rating=1620.0))
        session.commit()
    ratings = SqlRatingRepository(sessions)
    assert ratings.get_rating(user.id, "blitz") == 1620.0
    assert ratings.get_rating(user.id, "rapid") is None
