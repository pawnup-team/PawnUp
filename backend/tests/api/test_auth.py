from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient

from pawnup.adapters.api.deps import get_user_repository
from pawnup.adapters.auth.security import ALGORITHM, hash_password, verify_password
from pawnup.config import Settings, get_settings
from pawnup.main import app
from tests.fakes import FakeUserRepository

SECRET = "test-secret-test-secret-test-secret-123"
PASSWORD = "correct horse"


@pytest.fixture
def client():
    users = FakeUserRepository()
    app.dependency_overrides[get_user_repository] = lambda: users
    app.dependency_overrides[get_settings] = lambda: Settings(jwt_secret=SECRET)
    yield TestClient(app)
    app.dependency_overrides.clear()


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def register(client, username="Ana", password=PASSWORD):
    return client.post("/auth/register", json={"username": username, "password": password})


def test_register_then_login_then_me(client):
    assert register(client).status_code == 201
    login = client.post("/auth/login", json={"username": "ana", "password": PASSWORD})
    assert login.status_code == 200
    me = client.get("/auth/me", headers=bearer(login.json()["access_token"]))
    assert me.json() == {
        "id": login.json()["participant"]["id"],
        "is_guest": False,
        "username": "Ana",
    }


def test_register_returns_a_working_token(client):
    token = register(client).json()["access_token"]
    assert client.get("/auth/me", headers=bearer(token)).status_code == 200


@pytest.mark.parametrize("other", ["Ana", "ANA", "aNa"])
def test_duplicate_username_is_rejected_ignoring_case(client, other):
    register(client)
    assert register(client, other).status_code == 409


@pytest.mark.parametrize("username", ["ab", "a" * 21, "has space", "knight♞", "semi;colon"])
def test_invalid_usernames_are_rejected(client, username):
    assert register(client, username).status_code == 422


def test_short_password_is_rejected(client):
    assert register(client, password="short").status_code == 422


def test_wrong_password_and_unknown_user_look_the_same(client):
    register(client)
    wrong = client.post("/auth/login", json={"username": "Ana", "password": "nope-nope"})
    unknown = client.post("/auth/login", json={"username": "Nobody", "password": PASSWORD})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_passwords_are_hashed_with_argon2(client):
    stored = hash_password(PASSWORD)
    assert stored.startswith("$argon2id$") and PASSWORD not in stored
    assert verify_password(PASSWORD, stored) and not verify_password("wrong-pass", stored)


def test_me_needs_a_token(client):
    assert client.get("/auth/me").status_code == 401


def test_tampered_token_is_rejected(client):
    token = register(client).json()["access_token"]
    head, payload, signature = token.split(".")
    flipped = signature[:-2] + ("AA" if not signature.endswith("AA") else "BB")
    assert client.get("/auth/me", headers=bearer(f"{head}.{payload}.{flipped}")).status_code == 401
    claims = {"sub": "x", "exp": datetime.now(UTC) + timedelta(hours=1)}
    forged = jwt.encode(claims, "other-secret-other-secret-other-secret-123", algorithm=ALGORITHM)
    assert client.get("/auth/me", headers=bearer(forged)).status_code == 401


def test_expired_token_is_rejected(client):
    user_id = register(client).json()["participant"]["id"]
    claims = {"sub": user_id, "guest": False, "exp": datetime.now(UTC) - timedelta(seconds=5)}
    expired = jwt.encode(claims, SECRET, algorithm=ALGORITHM)
    assert client.get("/auth/me", headers=bearer(expired)).status_code == 401


def test_guest_token_works_and_is_marked_as_guest(client):
    guest = client.post("/auth/guest")
    assert guest.status_code == 201
    me = client.get("/auth/me", headers=bearer(guest.json()["access_token"]))
    assert me.status_code == 200
    assert me.json()["is_guest"] is True and me.json()["username"] is None
    assert me.json()["id"].startswith("guest-")


def test_a_token_for_a_user_that_no_longer_exists_is_rejected(client):
    token = register(client).json()["access_token"]
    app.dependency_overrides[get_user_repository] = lambda: FakeUserRepository()
    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_cors_allows_the_local_frontend(client):
    response = client.options(
        "/auth/login",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"},
    )
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_register_login_me_against_real_postgres(sessions):
    from pawnup.adapters.db.repositories import SqlUserRepository

    users = SqlUserRepository(sessions)
    app.dependency_overrides[get_user_repository] = lambda: users
    app.dependency_overrides[get_settings] = lambda: Settings(jwt_secret=SECRET)
    try:
        client = TestClient(app)
        assert register(client).status_code == 201
        assert register(client, "ANA").status_code == 409  # the unique index, not just the fake
        token = client.post("/auth/login", json={"username": "ana", "password": PASSWORD}).json()[
            "access_token"
        ]
        assert client.get("/auth/me", headers=bearer(token)).json()["username"] == "Ana"
    finally:
        app.dependency_overrides.clear()


# ---- change password ---------------------------------------------------------------------


def change(client, token, current=PASSWORD, new="a brand new secret"):
    return client.post(
        "/auth/password",
        json={"currentPassword": current, "newPassword": new},
        headers=bearer(token) if token else {},
    )


def login(client, password, username="Ana"):
    return client.post("/auth/login", json={"username": username, "password": password})


def test_a_user_changes_their_password_and_only_the_new_one_logs_in(client):
    token = register(client).json()["access_token"]
    assert change(client, token).status_code == 204
    assert login(client, "a brand new secret").status_code == 200
    assert login(client, PASSWORD).status_code == 401


def test_a_wrong_current_password_changes_nothing_and_is_not_a_401(client):
    token = register(client).json()["access_token"]
    response = change(client, token, current="not my password")
    assert response.status_code == 403  # a 401 would sign the browser out
    assert login(client, PASSWORD).status_code == 200


def test_a_too_short_or_too_long_new_password_is_refused(client):
    token = register(client).json()["access_token"]
    assert change(client, token, new="short").status_code == 422
    assert change(client, token, new="x" * 129).status_code == 422
    assert change(client, token, new="x" * 128).status_code == 204
    assert login(client, "x" * 128).status_code == 200


def test_a_guest_cannot_change_a_password(client):
    guest = client.post("/auth/guest").json()["access_token"]
    assert change(client, guest).status_code == 403


def test_changing_a_password_needs_a_token(client):
    assert change(client, None).status_code == 401


def test_a_password_change_touches_only_that_users_hash(client):
    ana = register(client, "Ana").json()["access_token"]
    register(client, "Bob")
    change(client, ana)
    assert login(client, PASSWORD, "Bob").status_code == 200
