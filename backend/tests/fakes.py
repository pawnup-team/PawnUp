from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID, uuid4

from pawnup.domain.termination import Result, Termination
from pawnup.ports import GameRecord, MoveRecord, UsernameTaken, UserRecord


class FakeTimeSource:
    """A TimeSource whose time only moves when a test says so."""

    def __init__(self, start_ms: int = 0) -> None:
        self._now = start_ms

    def now_ms(self) -> int:
        return self._now

    def advance(self, ms: int) -> None:
        self._now += ms


class FakeUserRepository:
    """In-memory UserRepository for service and API tests; same rules as the SQL one."""

    def __init__(self) -> None:
        self._users: dict[UUID, UserRecord] = {}

    def add(self, username: str, password_hash: str) -> UserRecord:
        if self.get_by_username(username):
            raise UsernameTaken(username)
        user = UserRecord(uuid4(), username, password_hash, datetime.now(UTC))
        self._users[user.id] = user
        return user

    def get(self, user_id: UUID) -> UserRecord | None:
        return self._users.get(user_id)

    def get_by_username(self, username: str) -> UserRecord | None:
        return next(
            (u for u in self._users.values() if u.username.lower() == username.lower()), None
        )


class FakeGameRepository:
    """In-memory GameRepository for service tests."""

    def __init__(self) -> None:
        self._games: dict[UUID, GameRecord] = {}

    def create(self, game: GameRecord) -> None:
        self._games[game.id] = replace(game, moves=[])

    def append_move(
        self,
        game_id: UUID,
        move: MoveRecord,
        ending: tuple[Result, Termination] | None = None,
    ) -> None:
        self._games[game_id].moves.append(move)
        if ending:
            self.finish(game_id, *ending)

    def finish(self, game_id: UUID, result: Result, termination: Termination) -> None:
        game = self._games[game_id]
        game.status, game.result, game.termination = "finished", result, termination

    def get(self, game_id: UUID) -> GameRecord | None:
        return self._games.get(game_id)

    def live_games(self) -> list[GameRecord]:
        return [g for g in self._games.values() if g.status == "live"]


class FakeRatingRepository:
    """In-memory RatingRepository; tests set ratings with `set`."""

    def __init__(self) -> None:
        self._ratings: dict[tuple[UUID, str], float] = {}

    def set(self, user_id: UUID, category: str, rating: float) -> None:
        self._ratings[(user_id, category)] = rating

    def get_rating(self, user_id: UUID, category: str) -> float | None:
        return self._ratings.get((user_id, category))
