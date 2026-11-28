"""Challenges on in-memory fakes, with fake time, colors and ids."""

import itertools
from uuid import UUID

import pytest

from pawnup.domain.challenge import CHALLENGE_LIFETIME_MS
from pawnup.services.challenge_service import ChallengeRejected, ChallengeService, new_challenge_id
from pawnup.services.game_service import GameService, Seat
from pawnup.services.matchmaking_service import Matchmaking
from tests.fakes import (
    FakeGameRepository,
    FakeRatingRepository,
    FakeTimeSource,
    FakeUserRepository,
)
from tests.services.test_matchmaking_service import FixedRandom

GUEST = Seat("guest-g", True)


class Club:
    def __init__(self, roll=0.1):
        self.time = FakeTimeSource(1_000_000)
        self.users = FakeUserRepository()
        self.games = GameService(FakeGameRepository(), self.users, self.time)
        self.ratings = FakeRatingRepository()
        self.matchmaking = Matchmaking(self.games, self.ratings, self.time, FixedRandom())
        ids = (f"c{n}" for n in itertools.count(1))
        self.challenges = ChallengeService(
            self.games, self.matchmaking, self.time, FixedRandom(roll), lambda: next(ids)
        )

    def user(self, name):
        return Seat(str(self.users.add(name, "hash").id), False, name)

    def rejected(self, seat, challenge_id):
        with pytest.raises(ChallengeRejected) as error:
            self.challenges.accept(seat, challenge_id)
        return error.value.code


@pytest.fixture
def club():
    return Club()


def test_create_opens_a_challenge_anyone_with_the_link_can_see(club):
    ana = club.user("ana")
    challenge, closed = club.challenges.create(ana, "5+3", rated=True)
    assert (challenge.id, str(challenge.time_control), challenge.rated) == ("c1", "5+3", True)
    assert closed == []
    view = club.challenges.view("c1")
    assert (view.creator_name, view.time_control, view.rated, view.status) == (
        "ana", "5+3", True, "open",
    )  # fmt: skip


def test_accepting_starts_a_live_game_for_both_and_closes_the_challenge(club):
    ana, bob = club.user("ana"), club.user("bob")
    club.challenges.create(ana, "5+3", rated=True)
    accepted = club.challenges.accept(bob, "c1")
    match = accepted.match
    assert (match.white, match.black) == (ana, bob)  # the roll 0.1 keeps the creator White
    assert match.time_control == "5+3" and match.rated
    assert club.games.active_game_id(ana.participant_id) == match.game_id
    assert club.games.active_game_id(bob.participant_id) == match.game_id
    assert club.challenges.view("c1").status == "taken"


def test_colors_are_random(club):
    flipped = Club(roll=0.9)
    ana, bob = flipped.user("ana"), flipped.user("bob")
    flipped.challenges.create(ana, "5+3", rated=False)
    match = flipped.challenges.accept(bob, "c1").match
    assert (match.white, match.black) == (bob, ana)


def test_a_challenge_skips_the_rating_window(club):  # R3 is about Matchmaking only
    weak, strong = club.user("weak"), club.user("strong")
    club.ratings.set(UUID(weak.participant_id), "blitz", 1000)
    club.ratings.set(UUID(strong.participant_id), "blitz", 2500)  # 1500 apart: past any window
    club.matchmaking.seek(weak, "5+3", rated=True)
    club.matchmaking.seek(strong, "5+3", rated=True)
    club.time.advance(10_000_000)
    assert club.matchmaking.tick() == []  # Matchmaking never pairs them
    club.matchmaking.cancel(strong.participant_id)
    club.challenges.create(weak, "5+3", rated=True)
    assert club.challenges.accept(strong, "c1").match.rated  # a Challenge does


def test_nobody_can_accept_their_own_challenge(club):
    ana = club.user("ana")
    club.challenges.create(ana, "5+3", rated=False)
    assert club.rejected(ana, "c1") == "cannot_accept_own_challenge"
    assert club.challenges.view("c1").status == "open"


def test_a_guest_cannot_accept_a_rated_challenge(club):  # R1
    club.challenges.create(club.user("ana"), "5+3", rated=True)
    assert club.rejected(GUEST, "c1") == "guests_cannot_play_rated"
    assert club.games.active_game_id(GUEST.participant_id) is None


def test_a_guest_can_accept_a_casual_challenge_and_create_one(club):
    club.challenges.create(club.user("ana"), "3+0", rated=False)
    assert not club.challenges.accept(GUEST, "c1").match.rated
    other = Club()
    other.challenges.create(GUEST, "3+0", rated=False)
    assert other.challenges.accept(other.user("bob"), "c1").match.white == GUEST


def test_a_guest_cannot_create_a_rated_challenge(club):  # R1
    with pytest.raises(ChallengeRejected) as error:
        club.challenges.create(GUEST, "5+3", rated=True)
    assert error.value.code == "guests_cannot_play_rated"


def test_only_offered_time_controls_can_be_challenged(club):
    with pytest.raises(ChallengeRejected) as error:
        club.challenges.create(club.user("ana"), "7+7", rated=False)
    assert error.value.code == "bad_time_control"


def test_one_open_challenge_per_creator_and_creating_one_cancels_the_seek(club):
    ana = club.user("ana")
    club.matchmaking.seek(ana, "5+3", rated=False)
    club.challenges.create(ana, "5+3", rated=False)
    assert not club.matchmaking.is_seeking(ana.participant_id)
    _, closed = club.challenges.create(ana, "3+0", rated=False)
    assert [(c.challenge_id, c.reason) for c in closed] == [("c1", "replaced")]
    assert club.challenges.view("c1").status == "cancelled"
    assert club.challenges.view("c2").status == "open"


def test_the_creator_leaving_cancels_the_challenge(club):
    ana = club.user("ana")
    club.challenges.create(ana, "5+3", rated=False)
    [closed] = club.challenges.cancel(ana.participant_id, "creator_left")
    assert (closed.challenge_id, closed.creator_id, closed.reason) == (
        "c1", ana.participant_id, "creator_left",
    )  # fmt: skip
    assert club.challenges.view("c1").status == "cancelled"
    assert club.rejected(club.user("bob"), "c1") == "unknown_challenge"


def test_a_challenge_expires_after_30_minutes(club):
    club.challenges.create(club.user("ana"), "5+3", rated=False)
    club.time.advance(CHALLENGE_LIFETIME_MS - 1)
    assert club.challenges.expire() == [] and club.challenges.view("c1").status == "open"
    club.time.advance(1)
    assert club.challenges.view("c1").status == "expired"  # even before the tick sweeps
    assert club.rejected(club.user("bob"), "c1") == "challenge_expired"


def test_the_tick_sweeps_expired_challenges(club):
    club.challenges.create(club.user("ana"), "5+3", rated=False)
    club.time.advance(CHALLENGE_LIFETIME_MS)
    [closed] = club.challenges.expire()
    assert closed.reason == "expired"


def test_a_participant_in_a_live_game_cannot_create_or_accept(club):
    ana, bob, cy = club.user("ana"), club.user("bob"), club.user("cy")
    club.challenges.create(ana, "5+3", rated=False)
    club.challenges.accept(bob, "c1")
    with pytest.raises(ChallengeRejected) as error:
        club.challenges.create(ana, "5+3", rated=False)
    assert error.value.code == "already_in_game"
    club.challenges.create(cy, "5+3", rated=False)
    assert club.rejected(bob, "c2") == "already_in_game"


def test_a_challenge_already_taken_cannot_be_accepted_again(club):
    club.challenges.create(club.user("ana"), "5+3", rated=False)
    club.challenges.accept(club.user("bob"), "c1")
    assert club.rejected(club.user("cy"), "c1") == "unknown_challenge"
    assert club.challenges.view("c1").status == "taken"


def test_an_unknown_challenge_is_rejected(club):
    assert club.rejected(club.user("bob"), "nope") == "unknown_challenge"
    assert club.challenges.view("nope") is None


def test_the_acceptors_seek_and_own_challenge_are_dropped_so_nobody_is_in_two_games(club):
    ana, bob, cy = club.user("ana"), club.user("bob"), club.user("cy")
    club.challenges.create(ana, "5+3", rated=False)
    club.matchmaking.seek(bob, "5+3", rated=False)
    club.challenges.create(bob, "3+0", rated=False)  # (this already cancels bob's Seek)
    club.matchmaking.seek(bob, "5+3", rated=False)  # bob seeks again while his link is open
    accepted = club.challenges.accept(bob, "c1")
    assert [(c.challenge_id, c.reason) for c in accepted.closed] == [("c2", "game_started")]
    club.matchmaking.seek(cy, "5+3", rated=False)
    assert club.matchmaking.tick() == []  # bob's Seek is gone: cy waits instead of pairing him
    assert club.rejected(cy, "c2") == "unknown_challenge"


def test_a_matchmaking_game_closes_its_players_challenges(club):
    ana, bob = club.user("ana"), club.user("bob")
    club.challenges.create(ana, "5+3", rated=False)
    club.matchmaking.seek(ana, "5+3", rated=False)  # ana seeks after creating her link
    matches = club.matchmaking.seek(bob, "5+3", rated=False)
    [closed] = club.challenges.games_started(matches)
    assert (closed.challenge_id, closed.reason) == ("c1", "game_started")


def test_a_second_accept_of_the_same_challenge_starts_no_second_game(club):
    club.challenges.create(club.user("ana"), "5+3", rated=False)
    bob, cy = club.user("bob"), club.user("cy")
    club.challenges.accept(bob, "c1")
    assert club.rejected(cy, "c1") == "unknown_challenge"
    assert club.games.active_game_id(cy.participant_id) is None


def test_real_ids_are_short_url_safe_and_different():
    ids = {new_challenge_id() for _ in range(1000)}
    assert len(ids) == 1000
    assert all(len(i) == 12 and all(c.isalnum() or c in "-_" for c in i) for i in ids)
