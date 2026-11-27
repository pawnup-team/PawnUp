import pytest
from fastapi.testclient import TestClient

from pawnup.adapters.api.deps import get_user_repository
from pawnup.adapters.auth.security import make_guest_token, make_user_token
from pawnup.config import Settings, get_settings
from pawnup.main import create_app
from pawnup.runtime import build_runtime
from pawnup.services.game_service import Seat
from tests.fakes import (
    FakeGameRepository,
    FakeRatingRepository,
    FakeTimeSource,
    FakeUserRepository,
)

SECRET = "ws-test-secret-ws-test-secret-ws-test-secret"


class FixedRandom:
    def random(self):
        return 0.1  # the longer-waiting Seek gets White


class Env:
    """The whole backend with in-memory repositories and a fake clock. The ticker is off:
    tests advance `time` and call `tick()` themselves."""

    def __init__(self):
        self.time = FakeTimeSource(1_000_000)
        self.users = FakeUserRepository()
        self.repo = FakeGameRepository()
        self.ratings = FakeRatingRepository(self.repo)
        self.runtime = build_runtime(self.users, self.repo, self.ratings, self.time, FixedRandom())
        self.app = create_app(self.runtime, ticker=False)
        self.app.dependency_overrides[get_settings] = lambda: Settings(jwt_secret=SECRET)
        self.app.dependency_overrides[get_user_repository] = lambda: self.users
        self.client = None

    def guest(self):
        token, guest_id = make_guest_token(SECRET, 60)
        return token, Seat(guest_id, True)

    def user(self, name, rating=None):
        record = self.users.add(name, "hash")
        if rating is not None:
            self.ratings.set(record.id, "blitz", rating)
        return make_user_token(SECRET, record.id, 60), Seat(str(record.id), False, name)

    def tick(self):
        self.client.portal.call(self.runtime.hub.tick)


@pytest.fixture
def env():
    e = Env()
    with TestClient(e.app) as client:  # one event loop shared by every socket
        e.client = client
        yield e


def signed_in(ws, token):
    ws.send_json({"type": "auth", "token": token})
    message = ws.receive_json()
    assert message["type"] == "auth_ok", message
    return message
