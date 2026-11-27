from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from pawnup.adapters.api.deps import get_runtime
from pawnup.runtime import Runtime

router = APIRouter(prefix="/users", tags=["users"])

RECENT_GAMES = 20


class RatingOut(BaseModel):
    category: str
    rating: float
    provisional: bool
    gamesCount: int


class RecordOut(BaseModel):
    wins: int
    losses: int
    draws: int


class GameOut(BaseModel):
    gameId: UUID
    opponent: str
    opponentIsGuest: bool
    color: str  # the profile user's color: "w" or "b"
    timeControl: str
    rated: bool
    result: str
    termination: str
    ratingBefore: float | None  # the profile user's Rating; only for a rated game
    ratingAfter: float | None
    finishedAt: datetime | None


class Profile(BaseModel):
    username: str
    joinedAt: datetime
    ratings: list[RatingOut]  # only the Rating Categories the user has played rated games in
    record: RecordOut
    recentGames: list[GameOut]


@router.get("/{username}")
def get_profile(username: str, runtime: Annotated[Runtime, Depends(get_runtime)]) -> Profile:
    """A registered user's public profile. Guests have none. Usernames ignore case."""
    user = runtime.users.get_by_username(username)
    if user is None:
        raise HTTPException(404, "no such user")
    assert runtime.profiles is not None and runtime.rating_repo is not None
    counts = runtime.profiles.counts(user.id)
    return Profile(
        username=user.username,
        joinedAt=user.created_at,
        ratings=[
            RatingOut(category=r.category, rating=r.rating, provisional=r.provisional, gamesCount=r.games_count)
            for r in runtime.rating_repo.ratings_of(user.id)
        ],
        record=RecordOut(wins=counts.wins, losses=counts.losses, draws=counts.draws),
        recentGames=[
            GameOut(
                gameId=g.game_id, opponent=g.opponent, opponentIsGuest=g.opponent_is_guest,
                color=g.color, timeControl=g.time_control, rated=g.rated,
                result=g.result.value, termination=g.termination.value,
                ratingBefore=g.rating_change[0] if g.rating_change else None,
                ratingAfter=g.rating_change[1] if g.rating_change else None,
                finishedAt=g.finished_at,
            )
            for g in runtime.profiles.recent_games(user.id, RECENT_GAMES)
        ],
    )  # fmt: skip
