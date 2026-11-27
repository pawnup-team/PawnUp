from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from pawnup.adapters.api.deps import get_runtime
from pawnup.domain.rating_category import RatingCategory
from pawnup.runtime import Runtime

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])

LEADERBOARD_SIZE = 50


class LeaderboardRow(BaseModel):
    rank: int
    username: str
    rating: float
    provisional: bool  # shown with a "?", not hidden: with few users hiding would empty the board
    gamesCount: int


class Leaderboard(BaseModel):
    category: RatingCategory
    entries: list[LeaderboardRow]


@router.get("")
def get_leaderboard(
    category: RatingCategory, runtime: Annotated[Runtime, Depends(get_runtime)]
) -> Leaderboard:
    """The top 50 registered users in a Rating Category who have played a rated game in it."""
    entries = runtime.rating_repo.leaderboard(category.value, LEADERBOARD_SIZE)
    return Leaderboard(
        category=category,
        entries=[
            LeaderboardRow(
                rank=i, username=e.username, rating=e.rating,
                provisional=e.provisional, gamesCount=e.games_count,
            )
            for i, e in enumerate(entries, start=1)
        ],
    )  # fmt: skip
