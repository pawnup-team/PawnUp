"""Rule R1 on the real Postgres repositories: what the in-memory fakes cannot prove, namely that
applying ratings is one transaction, happens once, and loses no update under concurrency."""

import threading
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from pawnup.adapters.db.models import RatingRow
from pawnup.adapters.db.repositories import (
    SqlGameRepository,
    SqlRatingRepository,
    SqlUserRepository,
)
from pawnup.domain.termination import Result, Termination
from pawnup.ports import GameRecord, ParticipantRef
from pawnup.services.game_service import FinishedGame
from pawnup.services.rating_service import RatingService


class World:
    def __init__(self, sessions):
        self.sessions = sessions
        self.users = SqlUserRepository(sessions)
        self.games = SqlGameRepository(sessions)
        self.ratings = SqlRatingRepository(sessions)
        self.service = RatingService(self.ratings, self.games)

    def user(self, name) -> ParticipantRef:
        return ParticipantRef(user_id=self.users.add(name, "h").id)

    def finish(
        self,
        white,
        black,
        rated=True,
        result=Result.WHITE_WINS,
        termination=Termination.RESIGNATION,
        time_control="3+0",
        finished=True,
    ) -> FinishedGame:
        record = GameRecord(uuid4(), white, black, time_control, rated, "startpos")
        self.games.create(record)
        if finished:
            self.games.finish(record.id, result, termination)
        return FinishedGame(record.id, white, black, rated, time_control, result, termination)

    def row(self, ref, category="blitz") -> RatingRow | None:
        with self.sessions() as session:
            return session.scalar(
                select(RatingRow).where(
                    RatingRow.user_id == ref.user_id, RatingRow.category == category
                )
            )


@pytest.fixture
def w(sessions):
    return World(sessions)


def test_a_rated_game_between_users_changes_both_ratings_in_the_database(w):
    ana, bob = w.user("ana"), w.user("bob")
    finished = w.finish(ana, bob)
    changes = w.service.apply(finished)
    assert changes.white.after > 1500 > changes.black.after
    assert (w.row(ana).rating, w.row(ana).games_count) == (changes.white.after, 1)
    assert (w.row(bob).rating, w.row(bob).games_count) == (changes.black.after, 1)
    assert w.row(ana).rating_deviation < 350  # the deviation was saved too
    stored = w.games.get(finished.game_id)
    assert stored.white_rating == (1500, changes.white.after)
    assert stored.black_rating == (1500, changes.black.after)


def test_a_casual_game_changes_nothing(w):
    ana, bob = w.user("ana"), w.user("bob")
    assert w.service.apply(w.finish(ana, bob, rated=False)) is None
    assert w.row(ana) is None and w.row(bob) is None


def test_a_game_with_a_guest_changes_nothing(w):
    ana, guest = w.user("ana"), ParticipantRef(guest_id="g-1")
    assert w.service.apply(w.finish(ana, guest, rated=False)) is None  # a Guest plays casual
    assert w.row(ana) is None
    with pytest.raises(IntegrityError):  # and the database itself refuses a rated game with a Guest
        w.finish(ana, guest, rated=True)


def test_an_abandonment_in_a_rated_game_changes_ratings(w):
    ana, bob = w.user("ana"), w.user("bob")
    changes = w.service.apply(w.finish(ana, bob, termination=Termination.ABANDONMENT))
    assert changes.white.after > 1500 > changes.black.after
    assert w.row(ana).games_count == 1


def test_an_unfinished_game_changes_nothing(w):
    ana, bob = w.user("ana"), w.user("bob")
    unfinished = w.finish(ana, bob, finished=False)
    assert w.ratings.apply_game(unfinished.game_id, "blitz", lambda a, b: (a, b)) is None
    assert w.row(ana) is None


def test_applying_the_same_game_twice_changes_ratings_once(w):
    ana, bob = w.user("ana"), w.user("bob")
    finished = w.finish(ana, bob)
    first = w.service.apply(finished)
    assert w.service.apply(finished) is None
    assert w.row(ana).rating == first.white.after and w.row(ana).games_count == 1


def test_a_crash_before_the_commit_applies_nothing_and_pending_games_are_applied_once(w):
    ana, bob = w.user("ana"), w.user("bob")
    finished = w.finish(ana, bob)

    def crash(white, black):
        raise RuntimeError("the process dies half way")

    with pytest.raises(RuntimeError):
        w.ratings.apply_game(finished.game_id, "blitz", crash)
    assert w.row(ana) is None and w.games.get(finished.game_id).white_rating is None  # rolled back

    assert w.ratings.unapplied_game_ids() == [finished.game_id]
    assert w.service.apply_pending() == 1  # the restart applies it
    assert w.service.apply_pending() == 0  # and only once
    assert w.row(ana).games_count == 1 and w.ratings.unapplied_game_ids() == []


def test_two_games_for_the_same_user_finishing_together_lose_no_update(w):
    ana, bob, cy = w.user("ana"), w.user("bob"), w.user("cy")
    first, second = w.finish(ana, bob), w.finish(cy, ana)  # ana is in both
    barrier = threading.Barrier(2)

    def apply(finished):
        barrier.wait()
        w.service.apply(finished)

    threads = [threading.Thread(target=apply, args=(f,)) for f in (first, second)]
    [t.start() for t in threads]
    [t.join() for t in threads]

    assert w.row(ana).games_count == 2  # neither update was lost
    stored = [w.games.get(f.game_id) for f in (first, second)]
    # the two games were applied one after the other: the later one started from the earlier one
    ana_before = {g.id: (g.white_rating if g.white.user_id == ana.user_id else g.black_rating)
                  for g in stored}  # fmt: skip
    (a_before, a_after), (b_before, b_after) = sorted(ana_before.values())
    assert 1500 in (a_before, b_before)
    assert w.row(ana).rating in (a_after, b_after)
    assert b_before == a_after or a_before == b_after


def test_a_restart_applies_ratings_for_a_game_that_finished_without_them(w):
    ana, bob = w.user("ana"), w.user("bob")
    w.finish(ana, bob, result=Result.DRAW, termination=Termination.AGREEMENT)
    assert w.service.apply_pending() == 1
    assert abs(w.row(ana).rating - 1500) < 0.01 and w.row(ana).games_count == 1
