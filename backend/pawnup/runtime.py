"""The composition root: builds the services and the hub from ports. Production uses the SQL
adapters (`sql_runtime`); tests hand `create_app` a Runtime built from in-memory fakes."""

import random
from collections.abc import Callable
from dataclasses import dataclass

from pawnup.adapters.system import SystemTimeSource
from pawnup.adapters.ws.hub import Hub
from pawnup.domain.clock import TimeSource
from pawnup.ports import (
    GameRepository,
    ProfileRepository,
    RatingRepository,
    UserRepository,
)
from pawnup.services.challenge_service import ChallengeService, new_challenge_id
from pawnup.services.game_service import GameService
from pawnup.services.matchmaking_service import Matchmaking, RandomSource
from pawnup.services.rating_service import RatingService


@dataclass
class Runtime:
    users: UserRepository
    games: GameService
    matchmaking: Matchmaking
    hub: Hub
    ratings: RatingService
    rating_repo: RatingRepository  # the read side: Leaderboard and Profile
    challenges: ChallengeService
    profiles: ProfileRepository | None = None


def build_runtime(
    users: UserRepository,
    games: GameRepository,
    ratings: RatingRepository,
    time: TimeSource,
    rng: RandomSource,
    profiles: ProfileRepository | None = None,
    challenge_ids: Callable[[], str] = new_challenge_id,
) -> Runtime:
    rating_service = RatingService(ratings, games)
    service = GameService(games, users, time, on_finished=rating_service.apply)
    matchmaking = Matchmaking(service, ratings, time, rng)
    challenges = ChallengeService(service, matchmaking, time, rng, challenge_ids)
    return Runtime(
        users=users, games=service, matchmaking=matchmaking,
        hub=Hub(service, matchmaking, challenges, time), ratings=rating_service,
        rating_repo=ratings, challenges=challenges, profiles=profiles,
    )  # fmt: skip


def sql_runtime() -> Runtime:
    from pawnup.adapters.api.deps import session_factory
    from pawnup.adapters.db.profile import SqlProfileRepository
    from pawnup.adapters.db.repositories import (
        SqlGameRepository,
        SqlRatingRepository,
        SqlUserRepository,
    )

    sessions = session_factory()
    return build_runtime(
        SqlUserRepository(sessions),
        SqlGameRepository(sessions),
        SqlRatingRepository(sessions),
        SystemTimeSource(),
        random.Random(),
        SqlProfileRepository(sessions),
    )
