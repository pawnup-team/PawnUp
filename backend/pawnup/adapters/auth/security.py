import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

ALGORITHM = "HS256"
_hasher = PasswordHasher()  # argon2id with the library's current defaults
# Verified against when the username is unknown, so a miss costs as much as a wrong password.
_DUMMY_HASH = _hasher.hash("not-a-real-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        matches = _hasher.verify(password_hash or _DUMMY_HASH, password)
    except (VerificationError, InvalidHashError):
        return False
    return matches and password_hash is not None


@dataclass(frozen=True)
class CurrentParticipant:
    """Who is calling: a registered User (id = user id) or a Guest (id = guest id)."""

    id: str
    is_guest: bool


class InvalidToken(Exception):
    pass


def _encode(secret: str, subject: str, is_guest: bool, minutes: int) -> str:
    if not secret:
        raise RuntimeError("JWT_SECRET is not set")
    now = datetime.now(UTC)
    claims = {
        "sub": subject,
        "guest": is_guest,
        "iat": now,
        "exp": now + timedelta(minutes=minutes),
    }
    return jwt.encode(claims, secret, algorithm=ALGORITHM)


def make_user_token(secret: str, user_id: uuid.UUID, minutes: int) -> str:
    return _encode(secret, str(user_id), False, minutes)


def make_guest_token(secret: str, minutes: int) -> tuple[str, str]:
    guest_id = f"guest-{uuid.uuid4().hex}"
    return _encode(secret, guest_id, True, minutes), guest_id


def read_token(secret: str, token: str) -> CurrentParticipant:
    """Raises InvalidToken if the token is tampered with, expired or malformed."""
    if not secret:
        raise InvalidToken("server has no JWT_SECRET")
    try:
        claims = jwt.decode(
            token, secret, algorithms=[ALGORITHM], options={"require": ["exp", "sub"]}
        )
    except jwt.PyJWTError as error:
        raise InvalidToken(str(error)) from error
    return CurrentParticipant(id=claims["sub"], is_guest=claims.get("guest") is True)
