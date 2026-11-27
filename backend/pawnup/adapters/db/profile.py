from uuid import UUID

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, aliased, sessionmaker

from pawnup.adapters.db.models import GameRow, UserRow
from pawnup.domain.termination import Result, Termination
from pawnup.ports import GameCounts, ProfileGame


def _mine(user_id: UUID):
    return or_(GameRow.white_user_id == user_id, GameRow.black_user_id == user_id)


class SqlProfileRepository:
    def __init__(self, sessions: sessionmaker[Session]) -> None:
        self._sessions = sessions

    def counts(self, user_id: UUID) -> GameCounts:
        # both sides stated: against a Guest one user column is NULL, and NOT (NULL = x) is NULL
        won = case(
            ((GameRow.white_user_id == user_id) & (GameRow.result == Result.WHITE_WINS.value), 1),
            ((GameRow.black_user_id == user_id) & (GameRow.result == Result.BLACK_WINS.value), 1),
            else_=0,
        )
        drawn = case((GameRow.result == Result.DRAW.value, 1), else_=0)
        with self._sessions() as session:
            games, wins, draws = session.execute(
                select(func.count(), func.sum(won), func.sum(drawn)).where(
                    _mine(user_id), GameRow.status == "finished"
                )
            ).one()
        wins, draws = wins or 0, draws or 0
        return GameCounts(wins, games - wins - draws, draws)

    def recent_games(self, user_id: UUID, limit: int) -> list[ProfileGame]:
        white_user, black_user = aliased(UserRow), aliased(UserRow)
        query = (
            select(GameRow, white_user.username, black_user.username)
            .outerjoin(white_user, white_user.id == GameRow.white_user_id)
            .outerjoin(black_user, black_user.id == GameRow.black_user_id)
            .where(_mine(user_id), GameRow.status == "finished")
            .order_by(GameRow.finished_at.desc(), GameRow.id)
            .limit(limit)
        )
        with self._sessions() as session:
            rows = session.execute(query).all()
        games = []
        for game, white_name, black_name in rows:
            white = game.white_user_id == user_id
            opponent = black_name if white else white_name
            change = (
                (game.white_rating_before, game.white_rating_after)
                if white
                else (game.black_rating_before, game.black_rating_after)
            )
            games.append(
                ProfileGame(
                    game_id=game.id,
                    opponent=opponent or "Guest",
                    opponent_is_guest=opponent is None,
                    color="w" if white else "b",
                    time_control=game.time_control,
                    rated=game.rated,
                    result=Result(game.result),
                    termination=Termination(game.termination),
                    rating_change=None if change[0] is None else change,
                    finished_at=game.finished_at,
                )
            )
        return games
