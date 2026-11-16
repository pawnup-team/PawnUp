from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol
from uuid import UUID

from pawnup.domain.termination import Result, Termination


class TimeSource(Protocol):
    """Where 'now' comes from, so domain code never reads the wall clock."""

    def now_ms(self) -> int: ...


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


class RatingRepository(Protocol):
    def get_rating(self, user_id: UUID, category: str) -> float | None:
        """The user's rating in one Rating Category, or None if they have never played it."""
        ...
