from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID, uuid4

from pawnup.domain.glicko2 import Glicko2Rating
from pawnup.domain.termination import Result, Termination
from pawnup.ports import (
    GameRecord,
    MoveRecord,
    RatingChanges,
    SideRatingChange,
    UsernameTaken,
    UserRecord,
)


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

    def set_password(self, user_id: UUID, password_hash: str) -> None:
        self._users[user_id] = replace(self._users[user_id], password_hash=password_hash)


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
    """In-memory RatingRepository; tests set ratings with `set`. `games` is the fake game
    repository whose finished games `apply_game` reads and marks."""

    def __init__(self, games: FakeGameRepository | None = None) -> None:
        self._ratings: dict[tuple[UUID, str], Glicko2Rating] = {}
        self.games_count: dict[tuple[UUID, str], int] = {}
        self._games = games

    def set(self, user_id: UUID, category: str, rating: float) -> None:
        self._ratings[(user_id, category)] = Glicko2Rating(rating)

    def get_rating(self, user_id: UUID, category: str) -> float | None:
        found = self._ratings.get((user_id, category))
        return None if found is None else found.rating

    def full(self, user_id: UUID, category: str) -> Glicko2Rating:
        return self._ratings.get((user_id, category), Glicko2Rating())

    def apply_game(self, game_id, category, compute) -> RatingChanges | None:
        game = self._games.get(game_id) if self._games else None
        if (
            game is None or game.status != "finished" or not game.rated
            or game.white.user_id is None or game.black.user_id is None
            or game.white.user_id == game.black.user_id or game.white_rating is not None
        ):  # fmt: skip
            return None
        w_key, b_key = (game.white.user_id, category), (game.black.user_id, category)
        before = (self.full(*w_key), self.full(*b_key))
        after = compute(*before)
        for key, new in ((w_key, after[0]), (b_key, after[1])):
            self._ratings[key] = new
            self.games_count[key] = self.games_count.get(key, 0) + 1
        game.white_rating = (before[0].rating, after[0].rating)
        game.black_rating = (before[1].rating, after[1].rating)
        return RatingChanges(
            SideRatingChange(before[0].rating, after[0].rating, after[0].provisional),
            SideRatingChange(before[1].rating, after[1].rating, after[1].provisional),
        )

    def unapplied_game_ids(self) -> list[UUID]:
        games = self._games._games.values() if self._games else []
        return [
            g.id for g in games
            if g.status == "finished" and g.rated and g.white_rating is None
            and g.white.user_id is not None and g.black.user_id is not None
        ]  # fmt: skip
