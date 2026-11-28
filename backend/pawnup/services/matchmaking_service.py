"""Matchmaking: the queue of Seeks, and turning pairings into Live Games.

The pairing decision itself is the pure `pair` in domain/matchmaking.py (rule R3); this
module only keeps the queue and starts the games. In memory, so it assumes ONE server
instance, like GameService. Time and randomness are injected so tests are deterministic.
"""

from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from pawnup.domain.clock import TimeSource
from pawnup.domain.matchmaking import RatingWindow, Seek, WideningRatingWindow, pair
from pawnup.domain.rating_category import rating_category
from pawnup.domain.time_control import LOBBY_TIME_CONTROLS, TimeControl
from pawnup.ports import RatingRepository
from pawnup.services.game_service import GameService, Seat

DEFAULT_RATING = 1500  # a registered user with no Rating row yet (Glicko-2 default)


class RandomSource(Protocol):
    def random(self) -> float: ...


class SeekRejected(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code, self.message = code, message


@dataclass(frozen=True)
class Match:
    game_id: UUID
    white: Seat
    black: Seat
    time_control: str
    rated: bool


def start_match(
    games: GameService, rng: RandomSource, seats: tuple[Seat, Seat], time_control: str, rated: bool
) -> Match:
    """Start a Live Game between two Seats with random colors. The one way games begin, shared
    by Matchmaking and Challenges, so both pair players the same way."""
    white, black = seats if rng.random() < 0.5 else seats[::-1]
    game_id = games.start_game(white, black, time_control, rated)
    return Match(game_id, white, black, time_control, rated)


class Matchmaking:
    def __init__(
        self,
        games: GameService,
        ratings: RatingRepository,
        time: TimeSource,
        rng: RandomSource,
        window: RatingWindow | None = None,
    ) -> None:
        self._games, self._ratings, self._time, self._rng = games, ratings, time, rng
        self._window = window or WideningRatingWindow()
        self._queue: dict[str, tuple[Seek, Seat]] = {}  # one Seek per participant

    def is_seeking(self, participant_id: str) -> bool:
        return participant_id in self._queue

    def seek(self, seat: Seat, time_control: str, rated: bool) -> list[Match]:
        """Queue a Seek (replacing this participant's earlier one) and try to pair at once."""
        if time_control not in LOBBY_TIME_CONTROLS:
            raise SeekRejected("bad_time_control", f"{time_control!r} is not offered")
        if rated and seat.is_guest:  # R1: guests never play rated games
            raise SeekRejected("guests_cannot_play_rated", "Register to play rated games")
        if self._games.active_game_id(seat.participant_id) is not None:
            raise SeekRejected("already_in_game", "Finish your current game first")
        control = TimeControl.parse(time_control)
        self._queue[seat.participant_id] = (
            Seek(seat.participant_id, control, rated, self._rating(seat, control), self._now()),
            seat,
        )
        return self.tick()

    def cancel(self, participant_id: str) -> bool:
        return self._queue.pop(participant_id, None) is not None

    def tick(self) -> list[Match]:
        """Pair whoever can be paired now. Runs on every new Seek and about once a second,
        because a waiting Seek's Rating Window widens as time passes."""
        seeks = [seek for seek, _ in self._queue.values()]
        matches = []
        for pairing in pair(seeks, self._now(), self._window):
            first, second = pairing.first, pairing.second
            seats = (self._queue.pop(first.user_id)[1], self._queue.pop(second.user_id)[1])
            control = str(first.time_control)
            matches.append(start_match(self._games, self._rng, seats, control, first.rated))
        return matches

    def _rating(self, seat: Seat, control: TimeControl) -> int | None:
        if seat.is_guest:
            return None  # a guest has no rating
        stored = self._ratings.get_rating(UUID(seat.participant_id), rating_category(control).value)
        return round(stored) if stored is not None else DEFAULT_RATING

    def _now(self) -> int:
        return self._time.now_ms()
