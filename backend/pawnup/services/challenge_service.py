"""Challenges: an invitation link one Participant creates and anyone holding it can accept.

The rule of who may accept is the pure `can_accept` in domain/challenge.py. A Challenge does NOT
go through Matchmaking, so rule R3's Rating Window does not apply: the two players chose each
other. It starts its Live Game through `start_match`, exactly as Matchmaking does.

In memory, so it assumes ONE server instance, like the Seek queue. Time, randomness and the id
generator are injected so tests are deterministic.
"""

import secrets
from collections.abc import Callable
from dataclasses import dataclass

from pawnup.domain.challenge import Challenge, can_accept, is_expired
from pawnup.domain.clock import TimeSource
from pawnup.domain.rating_eligibility import Participant
from pawnup.domain.time_control import LOBBY_TIME_CONTROLS, TimeControl
from pawnup.services.game_service import GameService, Seat
from pawnup.services.matchmaking_service import Match, Matchmaking, RandomSource, start_match

CLOSED_KEPT = 1000  # closed Challenges remembered so their link can say what happened


def new_challenge_id() -> str:
    """Short, URL-safe and unguessable: 72 random bits."""
    return secrets.token_urlsafe(9)


class ChallengeRejected(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code, self.message = code, message


@dataclass(frozen=True)
class ChallengeView:
    """What a Challenge link shows, to anyone: never the creator's id."""

    id: str
    creator_name: str
    time_control: str
    rated: bool
    status: str  # "open" | "taken" | "expired" | "cancelled"


@dataclass(frozen=True)
class Closed:
    """A Challenge that closed because its creator's game started elsewhere, or they left or
    replaced it; the hub tells the creator with challenge_cancelled."""

    challenge_id: str
    creator_id: str
    reason: str  # "cancelled" | "expired" | "creator_left" | "game_started" | "replaced"


@dataclass(frozen=True)
class Accepted:
    match: Match
    closed: list[Closed]  # the acceptor's own open Challenge, if they had one


class ChallengeService:
    def __init__(
        self,
        games: GameService,
        matchmaking: Matchmaking,
        time: TimeSource,
        rng: RandomSource,
        new_id: Callable[[], str] = new_challenge_id,
    ) -> None:
        self._games, self._matchmaking, self._time, self._rng = games, matchmaking, time, rng
        self._new_id = new_id
        self._open: dict[str, tuple[Challenge, Seat]] = {}
        self._by_creator: dict[str, str] = {}  # one open Challenge per creator
        # shortcut: closed Challenges are kept in memory (the last CLOSED_KEPT) and lost on a
        # restart, so an old link then reads "unknown"; persist them if links must outlive restarts
        self._closed: dict[str, ChallengeView] = {}

    def create(self, seat: Seat, time_control: str, rated: bool) -> tuple[Challenge, list[Closed]]:
        """Open a Challenge. It replaces the creator's earlier one and cancels their Seek."""
        if time_control not in LOBBY_TIME_CONTROLS:
            raise ChallengeRejected("bad_time_control", f"{time_control!r} is not offered")
        if rated and seat.is_guest:  # R1: guests never play rated games
            raise ChallengeRejected("guests_cannot_play_rated", "Register to play rated games")
        if self._games.active_game_id(seat.participant_id) is not None:
            raise ChallengeRejected("already_in_game", "Finish your current game first")
        closed = self._close_creators([seat.participant_id], "replaced")
        self._matchmaking.cancel(seat.participant_id)
        challenge = Challenge(
            self._new_id(), seat.participant_id, Participant(seat.is_guest),
            TimeControl.parse(time_control), rated, self._time.now_ms(),
        )  # fmt: skip
        self._open[challenge.id] = (challenge, seat)
        self._by_creator[seat.participant_id] = challenge.id
        return challenge, closed

    def accept(self, seat: Seat, challenge_id: str) -> Accepted:
        """Start the Live Game, if the Challenge is open and `seat` may accept it."""
        entry = self._open.get(challenge_id)
        if entry is None:
            closed = self._closed.get(challenge_id)
            if closed is not None and closed.status == "expired":
                raise ChallengeRejected("challenge_expired", "This Challenge has expired")
            raise ChallengeRejected("unknown_challenge", "This Challenge is no longer open")
        challenge, creator = entry
        if is_expired(challenge, self._time.now_ms()):
            self._close(challenge.id, "expired")
            raise ChallengeRejected("challenge_expired", "This Challenge has expired")
        reason = can_accept(challenge, seat.participant_id, Participant(seat.is_guest))
        if reason == "cannot_accept_own_challenge":
            raise ChallengeRejected(reason, "Share this link with a friend instead")
        if reason == "guests_cannot_play_rated":
            raise ChallengeRejected(reason, "A rated Challenge needs an account")
        if self._games.active_game_id(seat.participant_id) is not None:
            raise ChallengeRejected("already_in_game", "Finish your current game first")
        if self._games.active_game_id(creator.participant_id) is not None:
            self._close(challenge.id, "cancelled")
            raise ChallengeRejected("unknown_challenge", "This Challenge is no longer open")

        match = start_match(
            self._games, self._rng, (creator, seat), str(challenge.time_control), challenge.rated
        )
        self._close(challenge.id, "taken")
        # nobody may be in two games: drop both players' Seeks and the acceptor's own Challenge
        for player in (creator, seat):
            self._matchmaking.cancel(player.participant_id)
        return Accepted(match, self._close_creators([seat.participant_id], "game_started"))

    def cancel(self, creator_id: str, reason: str = "cancelled") -> list[Closed]:
        return self._close_creators([creator_id], reason)

    def games_started(self, matches: list[Match]) -> list[Closed]:
        """Matchmaking started these games: their players' Challenges are closed."""
        ids = [seat.participant_id for m in matches for seat in (m.white, m.black)]
        return self._close_creators(ids, "game_started")

    def expire(self) -> list[Closed]:
        """Close every Challenge older than its lifetime. Called from the periodic tick."""
        now = self._time.now_ms()
        expired = [c for c, _ in self._open.values() if is_expired(c, now)]
        return [self._close(c.id, "expired") for c in expired]

    def view(self, challenge_id: str) -> ChallengeView | None:
        entry = self._open.get(challenge_id)
        if entry is not None and is_expired(entry[0], self._time.now_ms()):
            self._close(challenge_id, "expired")  # say so before the tick gets to it
        if challenge_id in self._open:
            challenge, creator = self._open[challenge_id]
            return _view(challenge, creator, "open")
        return self._closed.get(challenge_id)

    def _close_creators(self, creator_ids: list[str], reason: str) -> list[Closed]:
        ids = [self._by_creator[c] for c in creator_ids if c in self._by_creator]
        return [self._close(i, reason) for i in ids]

    def _close(self, challenge_id: str, reason: str) -> Closed:
        challenge, creator = self._open.pop(challenge_id)
        self._by_creator.pop(challenge.creator_id, None)
        status = reason if reason in ("taken", "expired") else "cancelled"
        self._closed[challenge_id] = _view(challenge, creator, status)
        while len(self._closed) > CLOSED_KEPT:
            self._closed.pop(next(iter(self._closed)))
        return Closed(challenge_id, challenge.creator_id, reason)


def _view(challenge: Challenge, creator: Seat, status: str) -> ChallengeView:
    name = creator.username if not creator.is_guest and creator.username else "Guest"
    return ChallengeView(challenge.id, name, str(challenge.time_control), challenge.rated, status)
