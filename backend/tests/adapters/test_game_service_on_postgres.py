"""The game service on the real Postgres repositories: what the in-memory fakes cannot prove."""

from pawnup.adapters.db.repositories import SqlGameRepository, SqlUserRepository
from pawnup.domain.termination import Result, Termination
from pawnup.services.game_service import GameService, Seat
from tests.fakes import FakeTimeSource


def test_a_rated_game_survives_a_restart_and_finishes_in_the_database(sessions):
    users, games = SqlUserRepository(sessions), SqlGameRepository(sessions)
    ana, bob = users.add("ana", "h"), users.add("bob", "h")
    white, black = Seat(str(ana.id), False, "ana"), Seat(str(bob.id), False, "bob")
    time = FakeTimeSource(5_000_000)

    service = GameService(games, users, time)
    game_id = service.start_game(white, black, "5+3", rated=True)
    time.advance(4_000)
    service.play_move(game_id, white.participant_id, "e2e4")
    service.play_move(game_id, black.participant_id, "e7e5")

    time.advance(3_600_000)  # the server restarts: new service, same database
    restarted = GameService(SqlGameRepository(sessions), users, time)
    restarted.rehydrate()
    snapshot = restarted.snapshot(game_id)
    assert [m.san for m in snapshot.moves] == ["e4", "e5"]
    assert (snapshot.white_ms, snapshot.black_ms) == (299_000, 303_000)  # downtime not charged
    assert snapshot.white.username == "ana" and snapshot.rated

    for who, uci in [(white, "f1c4"), (black, "b8c6"), (white, "d1h5"), (black, "g8f6")]:
        restarted.play_move(game_id, who.participant_id, uci)
    outcome = restarted.play_move(game_id, white.participant_id, "h5f7")  # Scholar's mate
    assert [type(e).__name__ for e in outcome.events] == ["MovePlayed", "GameEnded"]

    stored = games.get(game_id)
    assert (stored.status, stored.result, stored.termination) == (
        "finished", Result.WHITE_WINS, Termination.CHECKMATE,
    )  # fmt: skip
    assert len(stored.moves) == 7 and stored.rated
    assert SqlGameRepository(sessions).live_games() == []
