"""Rule R1 through the service, on in-memory fakes: which finished games change ratings."""

from uuid import uuid4

import pytest

from pawnup.domain import glicko2
from pawnup.domain.glicko2 import Glicko2Rating
from pawnup.domain.termination import Result, Termination
from pawnup.ports import GameRecord, ParticipantRef
from pawnup.services.game_service import FinishedGame
from pawnup.services.rating_service import RatingService
from tests.fakes import FakeGameRepository, FakeRatingRepository

ANA, BOB = ParticipantRef(user_id=uuid4()), ParticipantRef(user_id=uuid4())
GUEST = ParticipantRef(guest_id="g-1")


class Setup:
    def __init__(self):
        self.games = FakeGameRepository()
        self.ratings = FakeRatingRepository(self.games)
        self.service = RatingService(self.ratings, self.games)

    def finish(
        self,
        white=ANA,
        black=BOB,
        rated=True,
        result=Result.WHITE_WINS,
        termination=Termination.RESIGNATION,
        time_control="3+0",
    ) -> FinishedGame:
        record = GameRecord(uuid4(), white, black, time_control, rated, "startpos")
        self.games.create(record)
        self.games.finish(record.id, result, termination)
        return FinishedGame(record.id, white, black, rated, time_control, result, termination)


@pytest.fixture
def s():
    return Setup()


def test_a_rated_game_between_users_changes_both_ratings(s):
    changes = s.service.apply(s.finish())
    assert changes.white.after > 1500 > changes.black.after
    assert (changes.white.before, changes.black.before) == (1500, 1500)
    assert s.ratings.get_rating(ANA.user_id, "blitz") == changes.white.after
    assert s.ratings.get_rating(BOB.user_id, "blitz") == changes.black.after
    assert s.ratings.games_count == {(ANA.user_id, "blitz"): 1, (BOB.user_id, "blitz"): 1}


def test_each_player_is_rated_against_the_others_rating_from_before_the_game(s):
    s.ratings.set(ANA.user_id, "blitz", 1800)
    s.ratings.set(BOB.user_id, "blitz", 1400)
    changes = s.service.apply(s.finish(result=Result.BLACK_WINS))
    white, black = Glicko2Rating(1800), Glicko2Rating(1400)
    assert changes.white.after == pytest.approx(glicko2.update(white, [(black, 0.0)]).rating)
    assert changes.black.after == pytest.approx(glicko2.update(black, [(white, 1.0)]).rating)


def test_a_draw_between_equals_barely_moves_either_rating(s):
    changes = s.service.apply(s.finish(result=Result.DRAW, termination=Termination.AGREEMENT))
    assert abs(changes.white.after - 1500) < 0.01 and abs(changes.black.after - 1500) < 0.01


def test_a_casual_game_changes_nothing(s):
    assert s.service.apply(s.finish(rated=False)) is None
    assert s.ratings.games_count == {}


def test_a_game_with_a_guest_changes_nothing(s):
    assert s.service.apply(s.finish(white=GUEST)) is None
    assert s.service.apply(s.finish(black=GUEST)) is None
    assert s.ratings.games_count == {}


def test_an_abandonment_in_a_rated_game_changes_ratings(s):
    finished = s.finish(termination=Termination.ABANDONMENT)
    changes = s.service.apply(finished)
    assert changes.white.after > 1500 > changes.black.after


def test_the_rating_category_follows_the_time_control(s):
    s.service.apply(s.finish(time_control="1+0"))
    s.service.apply(s.finish(time_control="15+10"))
    assert s.ratings.get_rating(ANA.user_id, "bullet") > 1500
    assert s.ratings.get_rating(ANA.user_id, "rapid") > 1500
    assert s.ratings.get_rating(ANA.user_id, "blitz") is None


def test_an_unfinished_game_changes_nothing(s):
    record = GameRecord(uuid4(), ANA, BOB, "3+0", True, "startpos")
    s.games.create(record)  # still "live"
    assert s.ratings.apply_game(record.id, "blitz", lambda w, b: (w, b)) is None
    assert s.ratings.games_count == {}


def test_applying_the_same_game_twice_changes_ratings_once(s):
    finished = s.finish()
    first = s.service.apply(finished)
    assert s.service.apply(finished) is None
    assert s.ratings.get_rating(ANA.user_id, "blitz") == first.white.after
    assert s.ratings.games_count[(ANA.user_id, "blitz")] == 1


def test_after_a_crash_pending_games_are_applied_once(s):
    s.finish()  # finished in the database, but the process died before applying ratings
    s.finish(rated=False)
    s.finish(white=GUEST)
    assert s.service.apply_pending() == 1
    assert s.service.apply_pending() == 0
    assert s.ratings.games_count[(ANA.user_id, "blitz")] == 1
