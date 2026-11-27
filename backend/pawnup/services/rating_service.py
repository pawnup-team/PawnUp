"""Applies Glicko-2 to a finished game, if rule R1 says its ratings change."""

from collections.abc import Callable

from pawnup.domain import glicko2
from pawnup.domain.glicko2 import Glicko2Rating
from pawnup.domain.rating_category import rating_category
from pawnup.domain.rating_eligibility import Participant, changes_ratings
from pawnup.domain.termination import Result
from pawnup.domain.time_control import TimeControl
from pawnup.ports import GameRepository, ParticipantRef, RatingChanges, RatingRepository
from pawnup.services.game_service import FinishedGame

_WHITE_SCORE = {Result.WHITE_WINS: 1.0, Result.DRAW: 0.5, Result.BLACK_WINS: 0.0}

Compute = Callable[[Glicko2Rating, Glicko2Rating], tuple[Glicko2Rating, Glicko2Rating]]


def _participant(ref: ParticipantRef) -> Participant:
    return Participant(is_guest=ref.user_id is None)


class RatingService:
    def __init__(self, ratings: RatingRepository, games: GameRepository) -> None:
        self._ratings = ratings
        self._games = games

    def apply(self, game: FinishedGame) -> RatingChanges | None:
        """R1 decides. If the game changes ratings, both players are updated, each against the
        other's Rating from BEFORE the game, in one transaction and once
        (RatingRepository.apply_game). Returns None for a casual, guest or unfinished game."""
        white, black = _participant(game.white), _participant(game.black)
        if not changes_ratings(game.rated, white, black, game.termination):
            return None
        category = rating_category(TimeControl.parse(game.time_control))
        return self._ratings.apply_game(game.game_id, category.value, _compute(game.result))

    def apply_pending(self) -> int:
        """After a restart: apply the games that finished but whose ratings never were."""
        applied = 0
        for game_id in self._ratings.unapplied_game_ids():
            record = self._games.get(game_id)
            if record and record.result and record.termination:
                finished = FinishedGame(
                    record.id, record.white, record.black, record.rated,
                    record.time_control, record.result, record.termination,
                )  # fmt: skip
                applied += self.apply(finished) is not None
        return applied


def _compute(result: Result) -> Compute:
    white_score = _WHITE_SCORE[result]

    def compute(white: Glicko2Rating, black: Glicko2Rating) -> tuple[Glicko2Rating, Glicko2Rating]:
        return (
            glicko2.update(white, [(black, white_score)]),
            glicko2.update(black, [(white, 1.0 - white_score)]),
        )

    return compute
