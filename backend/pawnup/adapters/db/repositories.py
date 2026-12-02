from collections.abc import Callable
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from pawnup.adapters.db.models import GameRow, MoveRow, RatingRow, UserRow
from pawnup.domain.glicko2 import PROVISIONAL_ABOVE, Glicko2Rating
from pawnup.domain.termination import Result, Termination
from pawnup.ports import (
    GameRecord,
    LeaderboardEntry,
    MoveRecord,
    ParticipantRef,
    RatingChanges,
    RatingEntry,
    SideRatingChange,
    UsernameTaken,
    UserRecord,
)


def _user(row: UserRow) -> UserRecord:
    return UserRecord(row.id, row.username, row.password_hash, row.created_at)


class SqlUserRepository:
    def __init__(self, sessions: sessionmaker[Session]) -> None:
        self._sessions = sessions

    def add(self, username: str, password_hash: str) -> UserRecord:
        with self._sessions() as session:
            row = UserRow(username=username, password_hash=password_hash)
            session.add(row)
            try:
                session.commit()
            except IntegrityError as error:
                raise UsernameTaken(username) from error
            return _user(row)

    def get(self, user_id: UUID) -> UserRecord | None:
        with self._sessions() as session:
            row = session.get(UserRow, user_id)
            return _user(row) if row else None

    def set_password(self, user_id: UUID, password_hash: str) -> None:
        with self._sessions.begin() as session:  # one transaction, one row
            row = session.get(UserRow, user_id)
            if row is None:
                raise KeyError(user_id)
            row.password_hash = password_hash

    def get_by_username(self, username: str) -> UserRecord | None:
        with self._sessions() as session:
            row = session.scalar(
                select(UserRow).where(func.lower(UserRow.username) == username.lower())
            )
            return _user(row) if row else None


def _game(row: GameRow, moves: list[MoveRow]) -> GameRecord:
    return GameRecord(
        id=row.id,
        white=ParticipantRef(row.white_user_id, row.white_guest_id),
        black=ParticipantRef(row.black_user_id, row.black_guest_id),
        time_control=row.time_control,
        rated=row.rated,
        start_fen=row.start_fen,
        status=row.status,
        result=Result(row.result) if row.result else None,
        termination=Termination(row.termination) if row.termination else None,
        started_at=row.started_at,
        finished_at=row.finished_at,
        moves=[
            MoveRecord(m.ply, m.uci, m.san, m.white_clock_ms, m.black_clock_ms)
            for m in sorted(moves, key=lambda m: m.ply)
        ],
        white_rating=_change(row.white_rating_before, row.white_rating_after),
        black_rating=_change(row.black_rating_before, row.black_rating_after),
    )


def _change(before: float | None, after: float | None) -> tuple[float, float] | None:
    return None if before is None or after is None else (before, after)


class SqlGameRepository:
    def __init__(self, sessions: sessionmaker[Session]) -> None:
        self._sessions = sessions

    def create(self, game: GameRecord) -> None:
        with self._sessions() as session:
            session.add(
                GameRow(
                    id=game.id,
                    white_user_id=game.white.user_id,
                    white_guest_id=game.white.guest_id,
                    black_user_id=game.black.user_id,
                    black_guest_id=game.black.guest_id,
                    time_control=game.time_control,
                    rated=game.rated,
                    start_fen=game.start_fen,
                )
            )
            session.commit()

    def append_move(
        self,
        game_id: UUID,
        move: MoveRecord,
        ending: tuple[Result, Termination] | None = None,
    ) -> None:
        with self._sessions() as session:  # one transaction: the move and the ending together
            session.add(
                MoveRow(
                    game_id=game_id,
                    ply=move.ply,
                    uci=move.uci,
                    san=move.san,
                    white_clock_ms=move.white_clock_ms,
                    black_clock_ms=move.black_clock_ms,
                )
            )
            if ending:
                self._mark_finished(session, game_id, *ending)
            session.commit()

    def finish(self, game_id: UUID, result: Result, termination: Termination) -> None:
        with self._sessions() as session:
            self._mark_finished(session, game_id, result, termination)
            session.commit()

    @staticmethod
    def _mark_finished(
        session: Session, game_id: UUID, result: Result, termination: Termination
    ) -> None:
        row = session.get(GameRow, game_id)
        if row is None:
            raise KeyError(game_id)
        row.status = "finished"
        row.result = result.value
        row.termination = termination.value
        row.finished_at = func.now()

    def get(self, game_id: UUID) -> GameRecord | None:
        with self._sessions() as session:
            row = session.get(GameRow, game_id)
            if row is None:
                return None
            moves = list(session.scalars(select(MoveRow).where(MoveRow.game_id == game_id)))
            return _game(row, moves)

    def live_games(self) -> list[GameRecord]:
        with self._sessions() as session:
            rows = list(session.scalars(select(GameRow).where(GameRow.status == "live")))
            moves = list(
                session.scalars(select(MoveRow).where(MoveRow.game_id.in_([r.id for r in rows])))
            )
            return [_game(r, [m for m in moves if m.game_id == r.id]) for r in rows]


class SqlRatingRepository:
    def __init__(self, sessions: sessionmaker[Session]) -> None:
        self._sessions = sessions

    def get_rating(self, user_id: UUID, category: str) -> float | None:
        with self._sessions() as session:
            return session.scalar(
                select(RatingRow.rating).where(
                    RatingRow.user_id == user_id, RatingRow.category == category
                )
            )

    def apply_game(
        self,
        game_id: UUID,
        category: str,
        compute: Callable[[Glicko2Rating, Glicko2Rating], tuple[Glicko2Rating, Glicko2Rating]],
    ) -> RatingChanges | None:
        with self._sessions.begin() as session:  # one transaction: commit at the end, or nothing
            game = session.scalar(select(GameRow).where(GameRow.id == game_id).with_for_update())
            white_id, black_id = (game.white_user_id, game.black_user_id) if game else (None, None)
            if (
                game is None
                or game.status != "finished"
                or not game.rated
                or white_id is None
                or black_id is None
                or white_id == black_id
                or game.white_rating_before is not None  # already applied
            ):
                return None
            for user_id in (white_id, black_id):  # a first game: start from the defaults
                session.execute(
                    pg_insert(RatingRow)
                    .values(user_id=user_id, category=category)
                    .on_conflict_do_nothing()
                )
            rows = {
                row.user_id: row
                for row in session.scalars(
                    select(RatingRow)
                    .where(
                        RatingRow.user_id.in_([white_id, black_id]),
                        RatingRow.category == category,
                    )
                    .order_by(RatingRow.user_id)  # one lock order everywhere: no deadlock
                    .with_for_update()
                )
            }
            white, black = rows[white_id], rows[black_id]
            before = (_glicko(white), _glicko(black))
            after = compute(*before)
            for row, new in ((white, after[0]), (black, after[1])):
                row.rating, row.rating_deviation, row.volatility = (
                    new.rating, new.deviation, new.volatility,
                )  # fmt: skip
                row.games_count += 1
            game.white_rating_before, game.white_rating_after = before[0].rating, after[0].rating
            game.black_rating_before, game.black_rating_after = before[1].rating, after[1].rating
            return RatingChanges(
                SideRatingChange(before[0].rating, after[0].rating, after[0].provisional),
                SideRatingChange(before[1].rating, after[1].rating, after[1].provisional),
            )

    def unapplied_game_ids(self) -> list[UUID]:
        with self._sessions() as session:
            return list(
                session.scalars(
                    select(GameRow.id).where(
                        GameRow.status == "finished",
                        GameRow.rated,
                        GameRow.white_user_id.is_not(None),
                        GameRow.black_user_id.is_not(None),
                        GameRow.white_rating_before.is_(None),
                    )
                )
            )

    def leaderboard(self, category: str, limit: int) -> list[LeaderboardEntry]:
        with self._sessions() as session:
            rows = session.execute(
                select(
                    UserRow.username,
                    RatingRow.rating,
                    RatingRow.rating_deviation,
                    RatingRow.games_count,
                )
                .join(UserRow, UserRow.id == RatingRow.user_id)
                .where(RatingRow.category == category, RatingRow.games_count >= 1)
                .order_by(RatingRow.rating.desc(), RatingRow.games_count.desc(), UserRow.username)
                .limit(limit)
            ).all()
        return [LeaderboardEntry(u, r, d > PROVISIONAL_ABOVE, n) for u, r, d, n in rows]

    def ratings_of(self, user_id: UUID) -> list[RatingEntry]:
        with self._sessions() as session:
            rows = session.scalars(
                select(RatingRow).where(RatingRow.user_id == user_id, RatingRow.games_count >= 1)
            ).all()
        return [
            RatingEntry(r.category, r.rating, r.rating_deviation > PROVISIONAL_ABOVE, r.games_count)
            for r in rows
        ]


def _glicko(row: RatingRow) -> Glicko2Rating:
    return Glicko2Rating(row.rating, row.rating_deviation, row.volatility)
