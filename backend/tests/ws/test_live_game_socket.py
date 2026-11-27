from uuid import UUID

import pytest
from starlette.websockets import WebSocketDisconnect

from pawnup.adapters.ws import endpoint
from pawnup.services.game_service import ABANDONMENT_TIMEOUT_MS
from tests.ws.conftest import signed_in


def start_game(env):
    """A live game between two guests, created directly (matchmaking has its own tests)."""
    (white_token, white), (black_token, black) = env.guest(), env.guest()
    game_id = str(env.runtime.games.start_game(white, black, "5+3", rated=False))
    return game_id, white_token, black_token


def join(ws, token, game_id):
    signed_in(ws, token)
    ws.send_json({"type": "join_game", "gameId": game_id})
    state = ws.receive_json()
    assert state["type"] == "game_state"
    return state


def join_both(white, black, white_token, black_token, game_id):
    """White joins first and is told Black is absent; Black's arrival is then announced."""
    join(white, white_token, game_id)
    assert white.receive_json()["type"] == "opponent_disconnected"
    join(black, black_token, game_id)
    assert white.receive_json()["type"] == "opponent_reconnected"


def both_play_opening(white, black, game_id):
    white.send_json({"type": "move", "gameId": game_id, "uci": "e2e4"})
    black.send_json({"type": "move", "gameId": game_id, "uci": "e7e5"})
    for ws in (white, black):
        ws.receive_json()
        ws.receive_json()


# ---- connecting ----------------------------------------------------------------------------


def test_a_guest_token_authenticates_and_ping_gets_pong(env):
    token, _ = env.guest()
    with env.client.websocket_connect("/ws") as ws:
        ok = signed_in(ws, token)
        assert ok["participant"]["isGuest"] is True and ok["activeGameId"] is None
        ws.send_json({"type": "ping"})
        assert ws.receive_json() == {"type": "pong", "serverTime": env.time.now_ms()}


def test_a_registered_user_is_identified_by_username(env):
    token, _ = env.user("ana")
    with env.client.websocket_connect("/ws") as ws:
        ok = signed_in(ws, token)
        assert ok["participant"]["username"] == "ana" and ok["participant"]["isGuest"] is False


@pytest.mark.parametrize("token", ["garbage", "a.b.c"])
def test_an_invalid_token_is_refused_and_the_socket_closed(env, token):
    with env.client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "auth", "token": token})
        assert ws.receive_json()["code"] == "invalid_token"
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == endpoint.CLOSE_UNAUTHORISED


def test_a_token_for_a_user_that_no_longer_exists_is_refused(env):
    token, _ = env.user("ana")
    env.users._users.clear()
    with env.client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "auth", "token": token})
        assert ws.receive_json()["code"] == "invalid_token"


def test_the_first_message_must_be_auth(env):
    with env.client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "ping"})
        assert ws.receive_json()["code"] == "auth_required"
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()


def test_no_auth_in_time_closes_the_socket(env, monkeypatch):
    monkeypatch.setattr(endpoint, "AUTH_TIMEOUT_S", 0.2)
    with env.client.websocket_connect("/ws") as ws:
        assert ws.receive_json()["code"] == "auth_timeout"
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()


def test_garbage_after_auth_is_an_error_not_a_disconnect(env):
    token, _ = env.guest()
    with env.client.websocket_connect("/ws") as ws:
        signed_in(ws, token)
        ws.send_text("not json")
        assert ws.receive_json()["code"] == "bad_message"
        ws.send_json({"type": "move", "gameId": "x"})  # missing uci
        assert ws.receive_json()["code"] == "bad_message"
        ws.send_json({"type": "ping"})
        assert ws.receive_json()["type"] == "pong"


# ---- playing -------------------------------------------------------------------------------


def test_join_game_returns_the_full_state_and_only_players_may_join(env):
    game_id, white_token, _ = start_game(env)
    with env.client.websocket_connect("/ws") as ws:
        state = join(ws, white_token, game_id)
        assert state["color"] == "w" and state["status"] == "live" and state["moves"] == []
        assert state["clock"] == {"white": 300_000, "black": 300_000}
        assert state["sideToMove"] == "w" and state["timeControl"] == "5+3"
    stranger, _ = env.guest()
    with env.client.websocket_connect("/ws") as ws:
        signed_in(ws, stranger)
        ws.send_json({"type": "join_game", "gameId": game_id})
        assert ws.receive_json()["code"] == "not_a_player"
        ws.send_json({"type": "join_game", "gameId": "nope"})
        assert ws.receive_json()["code"] == "bad_game_id"
        ws.send_json({"type": "join_game", "gameId": "7b4e3b0e-0000-4000-8000-000000000000"})
        assert ws.receive_json()["code"] == "unknown_game"


def test_moves_are_broadcast_and_illegal_or_out_of_turn_moves_are_rejected(env):  # R2
    game_id, white_token, black_token = start_game(env)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)

        env.time.advance(2_000)
        white.send_json({"type": "move", "gameId": game_id, "uci": "e2e4"})
        for ws in (white, black):
            move = ws.receive_json()
            assert (move["type"], move["uci"], move["san"], move["ply"]) == (
                "move", "e2e4", "e4", 1,
            )  # fmt: skip
            assert move["clock"] == {"white": 301_000, "black": 300_000}
            assert move["serverTime"] == env.time.now_ms()

        black.send_json({"type": "move", "gameId": game_id, "uci": "e7e4"})  # illegal
        assert black.receive_json()["reason"] == "illegal"
        white.send_json({"type": "move", "gameId": game_id, "uci": "d2d4"})  # Black's turn
        assert white.receive_json()["reason"] == "not_your_turn"
        assert len(env.repo.get(UUID(game_id)).moves) == 1


def test_resigning_ends_the_game_for_both_players(env):
    game_id, white_token, black_token = start_game(env)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        black.send_json({"type": "resign", "gameId": game_id})
        for ws in (white, black):
            over = ws.receive_json()
            assert (over["type"], over["result"], over["termination"]) == (
                "game_over", "1-0", "resignation",
            )  # fmt: skip
        white.send_json({"type": "move", "gameId": game_id, "uci": "e2e4"})
        assert white.receive_json()["reason"] == "game_finished"


# ---- the clock -------------------------------------------------------------------------------


def test_a_move_after_the_clock_ran_out_loses_on_time(env):  # R5
    game_id, white_token, black_token = start_game(env)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        both_play_opening(white, black, game_id)
        env.time.advance(303_001)  # White's clock is at 303 s after the increment
        white.send_json({"type": "move", "gameId": game_id, "uci": "g1f3"})
        for ws in (white, black):
            over = ws.receive_json()
            assert (over["result"], over["termination"]) == ("0-1", "timeout")
        assert white.receive_json()["reason"] == "game_finished"


def test_the_tick_ends_a_game_whose_clock_ran_out_without_any_message(env):  # R5
    game_id, white_token, black_token = start_game(env)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        both_play_opening(white, black, game_id)
        env.time.advance(303_000)
        env.tick()
        assert white.receive_json()["termination"] == "timeout"
        assert black.receive_json()["termination"] == "timeout"


# ---- reconnection and abandonment ----------------------------------------------------------------


def test_a_dropped_player_is_announced_and_can_rejoin_with_the_full_state(env):
    game_id, white_token, black_token = start_game(env)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        white.send_json({"type": "move", "gameId": game_id, "uci": "e2e4"})
        white.receive_json()
        black.receive_json()

        black.close()  # Black's connection drops
        left = white.receive_json()
        assert left["type"] == "opponent_disconnected"
        assert left["abandonmentDeadline"] == env.time.now_ms() + ABANDONMENT_TIMEOUT_MS

        env.time.advance(10_000)
        with env.client.websocket_connect("/ws") as again:
            ok = signed_in(again, black_token)
            assert ok["activeGameId"] == game_id  # the client learns which game to rejoin
            again.send_json({"type": "join_game", "gameId": game_id})
            state = again.receive_json()
            assert state["color"] == "b" and [m["uci"] for m in state["moves"]] == ["e2e4"]
            assert white.receive_json()["type"] == "opponent_reconnected"


def test_staying_away_past_the_timeout_loses_by_abandonment(env):  # R1: counts as finished
    game_id, white_token, black_token = start_game(env)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        both_play_opening(white, black, game_id)
        black.close()
        assert white.receive_json()["type"] == "opponent_disconnected"
        env.time.advance(ABANDONMENT_TIMEOUT_MS)
        env.tick()
        over = white.receive_json()
        assert (over["result"], over["termination"]) == ("1-0", "abandonment")


# ---- ratings (R1) ----------------------------------------------------------------------------


def start_users_game(env, rated):
    (white_token, white), (black_token, black) = env.user("ana"), env.user("bob")
    game_id = str(env.runtime.games.start_game(white, black, "3+0", rated=rated))
    return game_id, white_token, black_token


def test_a_rated_game_ends_with_rating_changes_for_both_players(env):
    game_id, white_token, black_token = start_users_game(env, rated=True)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        black.send_json({"type": "resign", "gameId": game_id})
        overs = [ws.receive_json() for ws in (white, black)]
    assert overs[0] == overs[1]
    changes = overs[0]["ratingChanges"]
    assert changes["white"]["before"] == changes["black"]["before"] == 1500
    assert changes["white"]["after"] > 1500 > changes["black"]["after"]
    assert changes["white"]["provisional"] is True


def test_a_casual_game_ends_without_rating_changes(env):
    game_id, white_token, black_token = start_users_game(env, rated=False)
    with (
        env.client.websocket_connect("/ws") as white,
        env.client.websocket_connect("/ws") as black,
    ):
        join_both(white, black, white_token, black_token, game_id)
        black.send_json({"type": "resign", "gameId": game_id})
        assert white.receive_json()["ratingChanges"] is None
