from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol
from uuid import UUID

from pawnup.domain.glicko2 import Glicko2Rating
from pawnup.domain.termination import Result, Termination


class UsernameTaken(Exception):
    """Usernames are unique ignoring case."""


@dataclass(frozen=True)
class UserRecord:
    id: UUID
    username: str
    password_hash: str
    created_at: datetime


class UserRepository(Protocol):
    def add(self, username: str, password_hash: str) -> UserRecord:
        """Raises UsernameTaken if another user has the same username, ignoring case."""
        ...

    def get(self, user_id: UUID) -> UserRecord | None: ...

    def get_by_username(self, username: str) -> UserRecord | None:
        """Case-insensitive."""
        ...

    def set_password(self, user_id: UUID, password_hash: str) -> None:
        """Replace one User's password hash, and nothing else."""
        ...


@dataclass(frozen=True)
class MoveRecord:
    ply: int  # 1 = White's first move
    uci: str
    san: str
    white_clock_ms: int  # remaining clock after the move
    black_clock_ms: int


@dataclass(frozen=True)
class ParticipantRef:
    """A registered user (user_id) or a guest (guest_id); exactly one is set."""

    user_id: UUID | None = None
    guest_id: str | None = None

    def __post_init__(self) -> None:
        if (self.user_id is None) == (self.guest_id is None):
            raise ValueError("a participant is either a user or a guest")


@dataclass
class GameRecord:
    id: UUID
    white: ParticipantRef
    black: ParticipantRef
    time_control: str  # e.g. "5+3"
    rated: bool
    start_fen: str
    status: str = "live"  # "live" | "finished"
    result: Result | None = None
    termination: Termination | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None
    moves: list[MoveRecord] = field(default_factory=list)
    # (rating before, rating after) of each side; both None until the game's ratings are applied
    white_rating: tuple[float, float] | None = None
    black_rating: tuple[float, float] | None = None


class GameRepository(Protocol):
    def create(self, game: GameRecord) -> None: ...

    def append_move(
        self,
        game_id: UUID,
        move: MoveRecord,
        ending: tuple[Result, Termination] | None = None,
    ) -> None:
        """One row per accepted move, written before the move is acknowledged. If the move
        ended the game (checkmate...), `ending` is saved in the same transaction."""
        ...

    def finish(self, game_id: UUID, result: Result, termination: Termination) -> None: ...

    def get(self, game_id: UUID) -> GameRecord | None:
        """The game with its moves in ply order."""
        ...

    def live_games(self) -> list[GameRecord]:
        """Every unfinished game with its moves, to rebuild live games after a restart."""
        ...


@dataclass(frozen=True)
class SideRatingChange:
    before: float
    after: float
    provisional: bool  # of the new Rating


@dataclass(frozen=True)
class RatingEntry:
    """A user's Rating in one Rating Category, as the Leaderboard and the Profile show it."""

    category: str
    rating: float
    provisional: bool
    games_count: int


@dataclass(frozen=True)
class LeaderboardEntry:
    username: str
    rating: float
    provisional: bool
    games_count: int


@dataclass(frozen=True)
class RatingChanges:
    white: SideRatingChange
    black: SideRatingChange


@dataclass(frozen=True)
class ProfileGame:
    """One of a user's Recent games on their Profile, from that user's point of view."""

    game_id: UUID
    opponent: str  # a username, or "Guest"
    opponent_is_guest: bool
    color: str  # the user's color: "w" or "b"
    time_control: str
    rated: bool
    result: Result
    termination: Termination
    rating_change: tuple[float, float] | None  # the user's Rating (before, after); rated only
    finished_at: datetime | None


@dataclass(frozen=True)
class GameCounts:
    wins: int
    losses: int
    draws: int


class ProfileRepository(Protocol):
    def counts(self, user_id: UUID) -> GameCounts:
        """Wins, losses and draws over all the user's finished games."""
        ...

    def recent_games(self, user_id: UUID, limit: int) -> list[ProfileGame]:
        """The user's most recently finished games, newest first."""
        ...


class RatingRepository(Protocol):
    def get_rating(self, user_id: UUID, category: str) -> float | None:
        """The user's rating in one Rating Category, or None if they have never played it."""
        ...

    def apply_game(
        self,
        game_id: UUID,
        category: str,
        compute: Callable[[Glicko2Rating, Glicko2Rating], tuple[Glicko2Rating, Glicko2Rating]],
    ) -> RatingChanges | None:
        """Apply a finished rated game between two users to both Ratings, exactly once.

        In ONE transaction: lock the game and both Rating rows, call `compute(white, black)` with
        their Ratings from before the game, save both new Ratings, count the game, and record
        the change on the game. That record is the "ratings applied" marker: a game that already
        has it returns None, so a retry or a second call can never apply a game twice, and a
        crash before the commit applies nothing.
        """
        ...

    def unapplied_game_ids(self) -> list[UUID]:
        """Finished rated games between two users whose ratings were never applied (a crash)."""
        ...

    def leaderboard(self, category: str, limit: int) -> list[LeaderboardEntry]:
        """The best Ratings in a Rating Category, best first. Only users with a rated game in it;
        provisional ones are included and marked."""
        ...

    def ratings_of(self, user_id: UUID) -> list[RatingEntry]:
        """The user's Rating in each Rating Category they have played rated games in."""
        ...
