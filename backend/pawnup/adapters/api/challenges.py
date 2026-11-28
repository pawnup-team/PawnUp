from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from pawnup.adapters.api.deps import get_runtime
from pawnup.runtime import Runtime

router = APIRouter(prefix="/challenges", tags=["challenges"])


class ChallengeInfo(BaseModel):
    challengeId: str
    creator: str  # the creator's username, or "Guest"; never their id
    timeControl: str
    rated: bool
    status: Literal["open", "taken", "expired", "cancelled"]


@router.get("/{challenge_id}")
def get_challenge(
    challenge_id: str, runtime: Annotated[Runtime, Depends(get_runtime)]
) -> ChallengeInfo:
    """What a Challenge link shows before it is accepted (public)."""
    view = runtime.challenges.view(challenge_id)
    if view is None:
        raise HTTPException(404, "no such challenge")
    return ChallengeInfo(
        challengeId=view.id, creator=view.creator_name, timeControl=view.time_control,
        rated=view.rated, status=view.status,
    )  # fmt: skip
