from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from pawnup.adapters.db.models import GameRow, MoveRow, RatingRow, UserRow
from pawnup.domain.termination import Result, Termination
from pawnup.ports import (
    GameRecord,
    MoveRecord,
    ParticipantRef,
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
    )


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
