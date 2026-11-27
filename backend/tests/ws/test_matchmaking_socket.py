"""End to end: two clients authenticate, seek, get game_start, play and finish."""

from uuid import UUID

from tests.ws.conftest import signed_in


def seek(ws, time_control="5+3", rated=False):
    ws.send_json({"type": "seek", "timeControl": time_control, "rated": rated})


def test_two_users_seek_play_and_finish_by_resignation(env):
    ana_token, _ = env.user("ana")
    bob_token, _ = env.user("bob")
    with (
        env.client.websocket_connect("/ws") as ana,
        env.client.websocket_connect("/ws") as bob,
    ):
        signed_in(ana, ana_token)
        signed_in(bob, bob_token)

        seek(ana)
        assert ana.receive_json() == {"type": "seek_queued", "timeControl": "5+3", "rated": False}
        seek(bob)  # pairs at once: Bob never waits, so he gets no seek_queued

        start_ana, start_bob = ana.receive_json(), bob.receive_json()
        assert (start_ana["type"], start_ana["color"], start_bob["color"]) == (
            "game_start",
            "w",
            "b",
        )
        game_id = start_ana["gameId"]
        assert start_bob["gameId"] == game_id
        state = start_ana["game"]
        assert state["status"] == "live" and state["timeControl"] == "5+3" and not state["rated"]
        assert state["players"]["white"]["username"] == "ana"
        assert state["players"]["black"]["username"] == "bob"

        def say(ws, kind, **fields):
            ws.send_json({"type": kind, "gameId": game_id, **fields})

        say(ana, "move", uci="e2e4")
        assert ana.receive_json()["uci"] == "e2e4" and bob.receive_json()["uci"] == "e2e4"

        say(bob, "move", uci="e7e4")  # illegal (R2)
        assert bob.receive_json() == {
            "type": "move_rejected", "gameId": game_id, "reason": "illegal",
        }  # fmt: skip
        say(ana, "move", uci="d2d4")  # Black's turn (R2)
        assert ana.receive_json()["reason"] == "not_your_turn"

        say(bob, "move", uci="e7e5")
        assert ana.receive_json()["san"] == "e5" and bob.receive_json()["san"] == "e5"

        say(ana, "resign")
        for ws in (ana, bob):
            assert ws.receive_json() == {
                "type": "game_over", "gameId": game_id, "result": "0-1", "termination": "resignation",
                    "ratingChanges": None,
            }  # fmt: skip

    stored = env.repo.get(UUID(game_id))
    assert stored.status == "finished" and len(stored.moves) == 2


def test_a_game_can_be_played_to_checkmate(env):
    (a, b) = env.user("ana")[0], env.user("bob")[0]
    with env.client.websocket_connect("/ws") as ana, env.client.websocket_connect("/ws") as bob:
        signed_in(ana, a)
        signed_in(bob, b)
        seek(ana)
        ana.receive_json()
        seek(bob)
        game_id = ana.receive_json()["gameId"]
        bob.receive_json()
        for ws, uci in [(ana, "f2f3"), (bob, "e7e5"), (ana, "g2g4"), (bob, "d8h4")]:
            ws.send_json({"type": "move", "gameId": game_id, "uci": uci})
            ana.receive_json()
            bob.receive_json()
        for ws in (ana, bob):
            over = ws.receive_json()
            assert (over["result"], over["termination"]) == ("0-1", "checkmate")


def test_a_guest_cannot_seek_a_rated_game(env):  # R1
    token, _ = env.guest()
    with env.client.websocket_connect("/ws") as ws:
        signed_in(ws, token)
        seek(ws, rated=True)
        assert ws.receive_json()["code"] == "guests_cannot_play_rated"
        seek(ws, "7+7")
        assert ws.receive_json()["code"] == "bad_time_control"
        seek(ws)  # a casual seek is fine afterwards
        assert ws.receive_json()["type"] == "seek_queued"


def test_a_guest_and_a_user_can_play_a_casual_game(env):
    guest_token, _ = env.guest()
    user_token, _ = env.user("ana")
    with (
        env.client.websocket_connect("/ws") as guest,
        env.client.websocket_connect("/ws") as user,
    ):
        signed_in(guest, guest_token)
        signed_in(user, user_token)
        seek(guest, "3+0")
        guest.receive_json()
        seek(user, "3+0")
        start = guest.receive_json()
        assert start["type"] == "game_start" and start["game"]["rated"] is False
        assert start["game"]["players"]["white"]["isGuest"] is True


def test_cancel_seek_and_closing_the_socket_both_remove_the_seek(env):
    (a, seat_a), (b, seat_b) = env.guest(), env.guest()
    queue = env.runtime.matchmaking
    with env.client.websocket_connect("/ws") as one:
        signed_in(one, a)
        seek(one)
        one.receive_json()
        assert queue.is_seeking(seat_a.participant_id)
        one.send_json({"type": "cancel_seek"})
        assert one.receive_json()["type"] == "seek_cancelled"
        assert not queue.is_seeking(seat_a.participant_id)

    with env.client.websocket_connect("/ws") as two:
        signed_in(two, b)
        seek(two)
        two.receive_json()
        assert queue.is_seeking(seat_b.participant_id)
        two.close()
        env.client.portal.call(env.runtime.hub.tick)  # lets the server finish handling the close
    assert not queue.is_seeking(seat_b.participant_id)


def test_someone_already_in_a_game_cannot_seek_again(env):
    a, b = env.user("ana")[0], env.user("bob")[0]
    with env.client.websocket_connect("/ws") as ana, env.client.websocket_connect("/ws") as bob:
        signed_in(ana, a)
        signed_in(bob, b)
        seek(ana)
        ana.receive_json()
        seek(bob)
        ana.receive_json()
        bob.receive_json()
        seek(ana, "3+0")
        assert ana.receive_json()["code"] == "already_in_game"


def test_a_seek_outside_the_window_is_paired_once_it_has_waited_long_enough(env):  # R3
    a, b = env.user("ana", 1500)[0], env.user("bob", 1800)[0]
    with env.client.websocket_connect("/ws") as ana, env.client.websocket_connect("/ws") as bob:
        signed_in(ana, a)
        signed_in(bob, b)
        seek(ana, rated=True)
        assert ana.receive_json()["type"] == "seek_queued"
        seek(bob, rated=True)
        assert bob.receive_json()["type"] == "seek_queued"  # 300 apart: not paired yet
        env.tick()  # still nothing to pair

        env.time.advance(20_000)  # the window is now 300 wide
        env.tick()
        for ws in (ana, bob):
            start = ws.receive_json()
            assert start["type"] == "game_start" and start["game"]["rated"] is True


def test_a_game_start_reaches_a_player_with_two_tabs_open(env):
    a, b = env.user("ana")[0], env.user("bob")[0]
    with (
        env.client.websocket_connect("/ws") as tab1,
        env.client.websocket_connect("/ws") as tab2,
        env.client.websocket_connect("/ws") as bob,
    ):
        signed_in(tab1, a)
        signed_in(tab2, a)
        signed_in(bob, b)
        seek(tab1)
        tab1.receive_json()
        seek(bob)
        assert tab1.receive_json()["type"] == "game_start"
        assert tab2.receive_json()["type"] == "game_start"


def test_the_same_account_in_two_tabs_is_never_paired_with_itself(env):  # R3
    token, seat = env.user("ana")
    with env.client.websocket_connect("/ws") as tab1, env.client.websocket_connect("/ws") as tab2:
        signed_in(tab1, token)
        signed_in(tab2, token)
        seek(tab1)
        assert tab1.receive_json()["type"] == "seek_queued"
        seek(tab2)
        assert tab2.receive_json()["type"] == "seek_queued"
        env.time.advance(10_000_000)
        env.tick()
        assert env.runtime.games.live_game_ids() == []
        assert env.runtime.matchmaking.is_seeking(seat.participant_id)
