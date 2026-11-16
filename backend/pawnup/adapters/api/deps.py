from functools import lru_cache
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, sessionmaker

from pawnup.adapters.auth.security import CurrentParticipant, InvalidToken, read_token
from pawnup.adapters.db.repositories import SqlUserRepository
from pawnup.adapters.db.session import make_engine, make_session_factory
from pawnup.config import Settings, get_settings
from pawnup.ports import UserRepository


@lru_cache
def _session_factory() -> sessionmaker[Session]:
    return make_session_factory(make_engine())


def get_user_repository() -> UserRepository:
    return SqlUserRepository(_session_factory())


_bearer = HTTPBearer(auto_error=False)


def current_participant(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> CurrentParticipant:
    """The one dependency every protected endpoint uses: a User or a Guest, or 401."""
    unauthorised = HTTPException(
        401, "invalid or missing token", headers={"WWW-Authenticate": "Bearer"}
    )
    if credentials is None:
        raise unauthorised
    try:
        return read_token(settings.jwt_secret, credentials.credentials)
    except InvalidToken:
        raise unauthorised from None


def parse_user_id(participant: CurrentParticipant) -> UUID:
    return UUID(participant.id)
