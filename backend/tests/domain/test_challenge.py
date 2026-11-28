import pytest

from pawnup.domain.challenge import CHALLENGE_LIFETIME_MS, Challenge, can_accept, is_expired
from pawnup.domain.rating_eligibility import Participant
from pawnup.domain.time_control import TimeControl

USER, GUEST = Participant(is_guest=False), Participant(is_guest=True)


def challenge(rated=True, creator=USER, created_ms=0):
    return Challenge("abc", "ana", creator, TimeControl.parse("5+3"), rated, created_ms)


def test_another_user_may_accept():
    assert can_accept(challenge(), "bob", USER) is None


def test_nobody_may_accept_their_own_challenge():
    assert can_accept(challenge(), "ana", USER) == "cannot_accept_own_challenge"
    assert can_accept(challenge(rated=False), "ana", USER) == "cannot_accept_own_challenge"


@pytest.mark.parametrize("creator, acceptor", [(USER, GUEST), (GUEST, USER), (GUEST, GUEST)])
def test_a_rated_challenge_needs_two_users(creator, acceptor):  # R1
    assert can_accept(challenge(creator=creator), "bob", acceptor) == "guests_cannot_play_rated"


@pytest.mark.parametrize("creator, acceptor", [(USER, GUEST), (GUEST, USER), (GUEST, GUEST)])
def test_a_guest_may_accept_or_create_a_casual_challenge(creator, acceptor):
    assert can_accept(challenge(rated=False, creator=creator), "bob", acceptor) is None


def test_a_challenge_expires_after_its_lifetime():
    c = challenge(created_ms=1_000)
    assert not is_expired(c, 1_000 + CHALLENGE_LIFETIME_MS - 1)
    assert is_expired(c, 1_000 + CHALLENGE_LIFETIME_MS)
    assert CHALLENGE_LIFETIME_MS == 30 * 60 * 1000
