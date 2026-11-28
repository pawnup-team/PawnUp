"""The PGN of a Game already in the database gets its Date from the row's started_at: the PGN is
built on request, so Games that finished before the Date header existed are dated too."""

import io
import random
from datetime import UTC, datetime
from uuid import uuid4

import chess.pgn
from fastapi.testclient import TestClient
from sqlalchemy import update

from pawnup.adapters.db.models import GameRow
from pawnup.adapters.db.repositories import (
    SqlGameRepository,
    SqlRatingRepository,
    SqlUserRepository,
)
from pawnup.domain.termination import Result, Termination
from pawnup.main import create_app
from pawnup.ports import GameRecord, MoveRecord, ParticipantRef
from pawnup.runtime import build_runtime
from tests.fakes import FakeTimeSource


def test_an_existing_finished_game_is_dated_from_its_row(sessions):
    users, games = SqlUserRepository(sessions), SqlGameRepository(sessions)
    ana = ParticipantRef(user_id=users.add("ana", "h").id)
    guest = ParticipantRef(guest_id="g-1")
    record = GameRecord(uuid4(), ana, guest, "3+0", False, chess.STARTING_FEN)
    games.create(record)
    games.append_move(record.id, MoveRecord(1, "e2e4", "e4", 180_000, 180_000))
    games.finish(record.id, Result.BLACK_WINS, Termination.RESIGNATION)
    started = datetime(2026, 11, 20, 23, 45, 7, tzinfo=UTC)
    with sessions.begin() as session:  # as a row written before this change would look
        session.execute(update(GameRow).where(GameRow.id == record.id).values(started_at=started))

    runtime = build_runtime(
        users, games, SqlRatingRepository(sessions), FakeTimeSource(0), random.Random()
    )
    with TestClient(create_app(runtime, ticker=False)) as client:
        pgn = client.get(f"/games/{record.id}/pgn").text
    headers = chess.pgn.read_game(io.StringIO(pgn)).headers
    assert (headers["Date"], headers["UTCDate"], headers["UTCTime"]) == (
        "2026.11.20", "2026.11.20", "23:45:07",
    )  # fmt: skip
    assert headers["Result"] == "0-1"
