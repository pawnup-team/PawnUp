"""A Challenge: an invitation from one Participant, for one Time Control, Rated or Casual, that
anyone holding its link may accept to start a Live Game.

Challenges do not go through Matchmaking, so rule R3's Rating Window does not apply to them:
the two players chose each other. Rule R1 still does: a rated Challenge needs two Users.
"""

from dataclasses import dataclass

from pawnup.domain.rating_eligibility import Participant, can_play_rated
from pawnup.domain.time_control import TimeControl

CHALLENGE_LIFETIME_MS = 30 * 60 * 1000  # an open Challenge expires after 30 minutes


@dataclass(frozen=True)
class Challenge:
    id: str
    creator_id: str
    creator: Participant
    time_control: TimeControl
    rated: bool
    created_ms: int


def can_accept(challenge: Challenge, acceptor_id: str, acceptor: Participant) -> str | None:
    """None if `acceptor` may accept `challenge`, else the reason why not."""
    if acceptor_id == challenge.creator_id:
        return "cannot_accept_own_challenge"
    if challenge.rated and not (can_play_rated(challenge.creator) and can_play_rated(acceptor)):
        return "guests_cannot_play_rated"  # R1
    return None


def is_expired(challenge: Challenge, now_ms: int) -> bool:
    return now_ms - challenge.created_ms >= CHALLENGE_LIFETIME_MS
