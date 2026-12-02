from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from pawnup.adapters.api.deps import current_participant, get_user_repository, parse_user_id
from pawnup.adapters.auth.security import (
    CurrentParticipant,
    hash_password,
    make_guest_token,
    make_user_token,
    verify_password,
)
from pawnup.config import Settings, get_settings
from pawnup.ports import UsernameTaken, UserRepository

router = APIRouter(prefix="/auth", tags=["auth"])

# Username rules (proposal, see the Session 3 report): 3-20 characters, letters, digits, _ and -.
USERNAME_PATTERN = r"^[A-Za-z0-9_-]{3,20}$"


# Password rules: 8-128 characters, for registration and for a new password alike.
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]


class Credentials(BaseModel):
    username: str = Field(pattern=USERNAME_PATTERN)
    password: NewPassword


class PasswordChange(BaseModel):
    currentPassword: str = Field(max_length=128)
    newPassword: NewPassword


class LoginCredentials(BaseModel):
    # No pattern/length rules on login: a wrong guess is a 401, not a validation hint.
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


class Me(BaseModel):
    id: str
    is_guest: bool
    username: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    participant: Me


Users = Annotated[UserRepository, Depends(get_user_repository)]
Config = Annotated[Settings, Depends(get_settings)]


@router.post("/register", status_code=201)
def register(body: Credentials, users: Users, settings: Config) -> TokenResponse:
    try:
        user = users.add(body.username, hash_password(body.password))
    except UsernameTaken:
        raise HTTPException(409, "username already taken") from None
    token = make_user_token(settings.jwt_secret, user.id, settings.access_token_minutes)
    return TokenResponse(
        access_token=token, participant=Me(id=str(user.id), is_guest=False, username=user.username)
    )


@router.post("/login")
def login(body: LoginCredentials, users: Users, settings: Config) -> TokenResponse:
    user = users.get_by_username(body.username)
    if not verify_password(body.password, user.password_hash if user else None) or user is None:
        raise HTTPException(401, "wrong username or password")
    token = make_user_token(settings.jwt_secret, user.id, settings.access_token_minutes)
    return TokenResponse(
        access_token=token, participant=Me(id=str(user.id), is_guest=False, username=user.username)
    )


@router.post("/password", status_code=204)
def change_password(
    body: PasswordChange,
    participant: Annotated[CurrentParticipant, Depends(current_participant)],
    users: Users,
) -> None:
    """A registered User changes their own password. Wrong current password is a 403, not a 401:
    a 401 means "your token is no good" and signs the browser out."""
    if participant.is_guest:
        raise HTTPException(403, "guests have no password")
    user = users.get(parse_user_id(participant))
    if user is None:  # token for a user that no longer exists
        raise HTTPException(401, "invalid or missing token")
    if not verify_password(body.currentPassword, user.password_hash):
        raise HTTPException(403, "current password is wrong")
    users.set_password(user.id, hash_password(body.newPassword))


@router.post("/guest", status_code=201)
def guest(settings: Config) -> TokenResponse:
    token, guest_id = make_guest_token(settings.jwt_secret, settings.access_token_minutes)
    return TokenResponse(access_token=token, participant=Me(id=guest_id, is_guest=True))


@router.get("/me")
def me(
    participant: Annotated[CurrentParticipant, Depends(current_participant)], users: Users
) -> Me:
    if participant.is_guest:
        return Me(id=participant.id, is_guest=True)
    user = users.get(parse_user_id(participant))
    if user is None:  # token for a user that no longer exists
        raise HTTPException(401, "invalid or missing token")
    return Me(id=str(user.id), is_guest=False, username=user.username)
