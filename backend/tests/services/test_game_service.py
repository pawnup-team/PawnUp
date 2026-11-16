from uuid import uuid4

import pytest

from pawnup.domain.live_game import Color, RejectReason
from pawnup.domain.termination import Result, Termination
from pawnup.ports import GameRecord, MoveRecord, ParticipantRef
from pawnup.services.game_service import (
    ABANDONMENT_TIMEOUT_MS,
    FIRST_MOVE_TIMEOUT_MS,
    GameEnded,
    GameService,
    MovePlayed,
    NotAPlayer,
    PlayerDisconnected,
    PlayerReconnected,
    Seat,
)
from tests.fakes import FakeGameRepository, FakeTimeSource, FakeUserRepository

START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
W, B = Seat("guest-w", True), Seat("guest-b", True)


class World:
    def __init__(self, time_control="5+3"):
        self.time = FakeTimeSource(1_000_000)
        self.repo = FakeGameRepository()
        self.users = FakeUserRepository()
        self.service = self.new_service()
        self.game_id = self.service.start_game(W, B, time_control, rated=False)

    def new_service(self):
        return GameService(self.repo, self.users, self.time)

    def connect_both(self, service=None, game_id=None):
        service, game_id = service or self.service, game_id or self.game_id
        service.player_connected(game_id, W.participant_id)
        service.player_connected(game_id, B.participant_id)

    def move(self, who, uci, service=None):
        return (service or self.service).play_move(self.game_id, who.participant_id, uci)


@pytest.fixture
def world():
    w = World()
    w.connect_both()
    return w


@pytest.fixture
def midgame(world):
    """Two moves played (no time passes), so the first-move timeout is out of the picture."""
    world.move(W, "e2e4")
    world.move(B, "e7e5")
    return world


def test_a_legal_move_on_turn_is_saved_with_both_clocks(world):
    world.time.advance(10_000)
    outcome = world.move(W, "e2e4")
    assert outcome.rejected is None
    [played] = outcome.events
    assert isinstance(played, MovePlayed) and (played.ply, played.san) == (1, "e4")
    assert played.white_ms == 300_000 - 10_000 + 3_000  # charged, then incremented
    assert played.black_ms == 300_000
    [row] = world.repo.get(world.game_id).moves
    assert (row.ply, row.uci, row.white_clock_ms, row.black_clock_ms) == (
        1,
        "e2e4",
        293_000,
        300_000,
    )


def test_illegal_and_out_of_turn_moves_are_rejected_and_not_saved(world):  # R2
    assert world.move(W, "e2e5").rejected is RejectReason.ILLEGAL
    assert world.move(B, "e7e5").rejected is RejectReason.NOT_YOUR_TURN
    assert world.move(W, "zzzz").rejected is RejectReason.MALFORMED
    assert world.repo.get(world.game_id).moves == []


def test_the_mover_s_clock_stops_and_the_opponents_starts(world):
    world.move(W, "e2e4")
    world.time.advance(4_000)
    snapshot = world.service.snapshot(world.game_id)
    assert (snapshot.white_ms, snapshot.black_ms) == (303_000, 296_000)


def test_a_player_who_is_not_in_the_game_cannot_move(world):
    with pytest.raises(NotAPlayer):
        world.service.play_move(world.game_id, "guest-stranger", "e2e4")


def test_checkmate_saves_the_last_move_and_the_ending_together(world):  # R4
    for who, uci in [(W, "f2f3"), (B, "e7e5"), (W, "g2g4")]:
        world.move(who, uci)
    outcome = world.move(B, "d8h4")
    assert [type(e) for e in outcome.events] == [MovePlayed, GameEnded]
    stored = world.repo.get(world.game_id)
    assert (stored.status, stored.result, stored.termination) == (
        "finished", Result.BLACK_WINS, Termination.CHECKMATE,
    )  # fmt: skip
    assert len(stored.moves) == 4
    assert world.service.live_game_ids() == []
    assert world.move(W, "e2e4").rejected is RejectReason.GAME_FINISHED


def test_resignation_finishes_the_game_for_the_opponent(world):
    [ended] = world.service.resign(world.game_id, W.participant_id)
    assert (ended.result, ended.termination) == (Result.BLACK_WINS, Termination.RESIGNATION)
    assert world.repo.get(world.game_id).termination is Termination.RESIGNATION
    assert world.service.resign(world.game_id, W.participant_id) == []  # nothing left to resign


def test_finished_games_can_still_be_read(world):
    world.service.resign(world.game_id, B.participant_id)
    snapshot = world.service.snapshot(world.game_id)
    assert not snapshot.live and snapshot.result is Result.WHITE_WINS
    assert world.service.snapshot(uuid4()) is None


# ---- R5: the clock ----------------------------------------------------------------------


def test_flag_fall_is_a_loss_on_time_when_the_deadline_check_runs(midgame):  # R5
    world = midgame
    world.time.advance(302_999)
    assert world.service.check_game(world.game_id) == []
    world.time.advance(1)
    [ended] = world.service.check_game(world.game_id)
    assert (ended.result, ended.termination) == (Result.BLACK_WINS, Termination.TIMEOUT)
    assert world.repo.get(world.game_id).status == "finished"


def test_a_move_that_arrives_after_the_flag_is_too_late(midgame):  # R5
    world = midgame
    world.time.advance(303_001)
    outcome = world.move(W, "g1f3")
    assert outcome.rejected is RejectReason.GAME_FINISHED
    assert [e.termination for e in outcome.events] == [Termination.TIMEOUT]
    assert len(world.repo.get(world.game_id).moves) == 2


def test_flag_fall_against_insufficient_material_is_a_draw(world):  # R5
    record = GameRecord(
        uuid4(), W.ref, B.ref, "5+0", False, "4k3/8/8/8/8/8/8/R3K3 w - - 0 1"
    )  # Black has a bare king
    world.repo.create(record)
    service = world.new_service()
    service.rehydrate()
    world.time.advance(300_000)
    [ended] = service.check_game(record.id)
    assert (ended.result, ended.termination) == (Result.DRAW, Termination.INSUFFICIENT_MATERIAL)


# ---- abandonment -------------------------------------------------------------------------


def test_a_player_who_stays_away_past_the_timeout_loses_by_abandonment(midgame):
    world = midgame
    [left] = world.service.player_disconnected(world.game_id, Color.BLACK)
    assert isinstance(left, PlayerDisconnected)
    assert left.deadline_ms == world.time.now_ms() + ABANDONMENT_TIMEOUT_MS
    world.time.advance(ABANDONMENT_TIMEOUT_MS - 1)
    assert world.service.check_game(world.game_id) == []
    world.time.advance(1)
    [ended] = world.service.check_game(world.game_id)
    assert (ended.result, ended.termination) == (Result.WHITE_WINS, Termination.ABANDONMENT)


def test_coming_back_in_time_cancels_the_abandonment(midgame):
    world = midgame
    world.service.player_disconnected(world.game_id, Color.BLACK)
    world.time.advance(ABANDONMENT_TIMEOUT_MS - 1_000)
    events = world.service.player_connected(world.game_id, B.participant_id)
    assert events == [PlayerReconnected(world.game_id, Color.BLACK)]
    world.time.advance(ABANDONMENT_TIMEOUT_MS)
    assert world.service.check_game(world.game_id) == []


def test_if_both_players_are_gone_nobody_wins_by_abandonment_the_clock_decides(midgame):
    world = midgame
    world.service.player_disconnected(world.game_id, Color.WHITE)
    world.service.player_disconnected(world.game_id, Color.BLACK)
    world.time.advance(ABANDONMENT_TIMEOUT_MS + 1)
    assert world.service.check_game(world.game_id) == []
    world.time.advance(303_000)
    [ended] = world.service.check_game(world.game_id)
    assert ended.termination is Termination.TIMEOUT


def test_when_one_comes_back_the_other_s_expired_grace_ends_the_game(midgame):
    world = midgame
    world.service.player_disconnected(world.game_id, Color.WHITE)
    world.service.player_disconnected(world.game_id, Color.BLACK)
    world.time.advance(ABANDONMENT_TIMEOUT_MS + 1)
    [*_, ended] = world.service.player_connected(world.game_id, B.participant_id)
    assert (ended.result, ended.termination) == (Result.BLACK_WINS, Termination.ABANDONMENT)


def test_a_player_who_never_makes_the_first_move_loses_by_abandonment(world):
    world.time.advance(FIRST_MOVE_TIMEOUT_MS)
    [ended] = world.service.check_game(world.game_id)
    assert (ended.result, ended.termination) == (Result.BLACK_WINS, Termination.ABANDONMENT)


def test_the_first_move_timeout_restarts_for_black_after_white_moves(world):
    world.time.advance(FIRST_MOVE_TIMEOUT_MS - 1)
    world.move(W, "e2e4")
    world.time.advance(FIRST_MOVE_TIMEOUT_MS - 1)
    assert world.service.check_game(world.game_id) == []
    world.time.advance(1)
    [ended] = world.service.check_game(world.game_id)
    assert (ended.result, ended.termination) == (Result.WHITE_WINS, Termination.ABANDONMENT)


# ---- restart -----------------------------------------------------------------------------


def test_a_restart_rebuilds_the_game_from_the_database_and_play_continues(world):
    world.time.advance(20_000)
    world.move(W, "e2e4")
    world.time.advance(5_000)
    world.move(B, "e7e5")
    before = world.service.snapshot(world.game_id)

    world.time.advance(3_600_000)  # the server was down for an hour
    restarted = world.new_service()  # the old in-memory games are gone
    assert restarted.rehydrate() == []

    after = restarted.snapshot(world.game_id)
    assert after.fen == before.fen and [m.uci for m in after.moves] == ["e2e4", "e7e5"]
    assert (after.white_ms, after.black_ms) == (before.white_ms, before.black_ms)  # downtime free
    assert after.side_to_move is Color.WHITE
    restarted.player_connected(world.game_id, W.participant_id)
    restarted.player_connected(world.game_id, B.participant_id)
    assert world.move(W, "g1f3", restarted).rejected is None
    assert len(world.repo.get(world.game_id).moves) == 3


def test_after_a_restart_both_players_get_a_fresh_grace_period(world):
    world.move(W, "e2e4")
    world.time.advance(3_600_000)
    restarted = world.new_service()
    restarted.rehydrate()
    assert restarted.disconnected_until(world.game_id, Color.WHITE) == (
        world.time.now_ms() + ABANDONMENT_TIMEOUT_MS
    )
    world.time.advance(ABANDONMENT_TIMEOUT_MS - 1)
    assert restarted.check_game(world.game_id) == []


def test_a_game_that_was_already_over_when_the_server_died_is_finished_on_restart(world):
    for i, uci in enumerate(["f2f3", "e7e5", "g2g4", "d8h4"]):  # the ending write was lost
        world.repo.append_move(world.game_id, MoveRecord(i + 1, uci, uci, 1, 1))
    restarted = world.new_service()
    [ended] = restarted.rehydrate()
    assert ended.termination is Termination.CHECKMATE
    assert world.repo.get(world.game_id).status == "finished"
    assert restarted.live_game_ids() == []


def test_a_failed_save_rolls_the_game_back_to_what_the_database_holds(world):
    original = world.repo.append_move

    def failing(*args, **kwargs):
        world.repo.append_move = original
        raise RuntimeError("database down")

    world.repo.append_move = failing
    with pytest.raises(RuntimeError):
        world.move(W, "e2e4")
    assert world.service.snapshot(world.game_id).moves == []
    assert world.move(W, "e2e4").rejected is None  # the same move works once the DB is back


# ---- R1 ----------------------------------------------------------------------------------


def test_a_guest_cannot_start_a_rated_game():  # R1
    world = World()
    user = world.users.add("ana", "hash")
    registered = Seat(str(user.id), False, "ana")
    with pytest.raises(ValueError):
        world.service.start_game(registered, B, "5+3", rated=True)
    other = world.users.add("bob", "hash")
    game_id = world.service.start_game(registered, Seat(str(other.id), False, "bob"), "5+3", True)
    assert world.repo.get(game_id).white == ParticipantRef(user_id=user.id)
    assert world.service.snapshot(game_id).white.username == "ana"


def test_active_game_id_finds_a_participants_live_game(world):
    assert world.service.active_game_id("guest-w") == world.game_id
    assert world.service.active_game_id("guest-nobody") is None
    world.service.resign(world.game_id, W.participant_id)
    assert world.service.active_game_id("guest-w") is None
