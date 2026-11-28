"""Challenges over the real WebSocket endpoint (in-memory repositories, fake clock)."""

import time

from tests.ws.conftest import signed_in


def until(ws, kind):
    """Read messages until one of `kind` arrives (others, such as opponent notices, may come
    first) and return it."""
    for _ in range(10):
        message = ws.receive_json()
        if message["type"] == kind:
            return message
    raise AssertionError(f"no {kind} message")


def status(env, challenge_id):
    response = env.client.get(f"/challenges/{challenge_id}")
    return response.json()["status"] if response.status_code == 200 else response.status_code


def test_a_friend_accepts_a_rated_challenge_and_they_play_it_out(env):
    (ana_token, _), (bob_token, _) = env.user("ana"), env.user("bob")
    with (
        env.client.websocket_connect("/ws") as ana,
        env.client.websocket_connect("/ws") as bob,
    ):
        signed_in(ana, ana_token)
        signed_in(bob, bob_token)
        ana.send_json({"type": "create_challenge", "timeControl": "5+3", "rated": True})
        created = until(ana, "challenge_created")
        assert (created["timeControl"], created["rated"]) == ("5+3", True)
        challenge_id = created["challengeId"]

        info = env.client.get(f"/challenges/{challenge_id}").json()
        assert info == {
            "challengeId": challenge_id, "creator": "ana", "timeControl": "5+3",
            "rated": True, "status": "open",
        }  # fmt: skip

        bob.send_json({"type": "accept_challenge", "challengeId": challenge_id})
        ana_start, bob_start = until(ana, "game_start"), until(bob, "game_start")
        assert ana_start["gameId"] == bob_start["gameId"]
        assert {ana_start["color"], bob_start["color"]} == {"w", "b"}
        assert ana_start["game"]["rated"] and ana_start["game"]["timeControl"] == "5+3"
        assert status(env, challenge_id) == "taken"

        game_id = bob_start["gameId"]
        white = ana if ana_start["color"] == "w" else bob
        black = bob if white is ana else ana
        white.send_json({"type": "move", "gameId": game_id, "uci": "e2e4"})
        assert until(black, "move")["san"] == "e4"
        bob.send_json({"type": "resign", "gameId": game_id})
        ana_over, bob_over = until(ana, "game_over"), until(bob, "game_over")
        assert ana_over == bob_over and ana_over["termination"] == "resignation"
        assert ana_over["ratingChanges"] is not None  # a rated game between two Users (R1)


def test_a_guest_cannot_accept_a_rated_challenge(env):  # R1
    (ana_token, _), (guest_token, _) = env.user("ana"), env.guest()
    with (
        env.client.websocket_connect("/ws") as ana,
        env.client.websocket_connect("/ws") as guest,
    ):
        signed_in(ana, ana_token)
        signed_in(guest, guest_token)
        ana.send_json({"type": "create_challenge", "timeControl": "5+3", "rated": True})
        challenge_id = until(ana, "challenge_created")["challengeId"]
        guest.send_json({"type": "accept_challenge", "challengeId": challenge_id})
        error = until(guest, "error")
        assert error["code"] == "guests_cannot_play_rated"
        assert status(env, challenge_id) == "open"


def test_errors_for_your_own_and_for_an_unknown_challenge(env):
    (ana_token, _) = env.user("ana")
    with env.client.websocket_connect("/ws") as ana:
        signed_in(ana, ana_token)
        ana.send_json({"type": "create_challenge", "timeControl": "3+0", "rated": False})
        challenge_id = until(ana, "challenge_created")["challengeId"]
        ana.send_json({"type": "accept_challenge", "challengeId": challenge_id})
        assert until(ana, "error")["code"] == "cannot_accept_own_challenge"
        ana.send_json({"type": "accept_challenge", "challengeId": "no-such-link"})
        assert until(ana, "error")["code"] == "unknown_challenge"
    assert env.client.get("/challenges/no-such-link").status_code == 404


def test_cancelling_tells_the_creator_and_closes_the_link(env):
    (ana_token, _) = env.user("ana")
    with env.client.websocket_connect("/ws") as ana:
        signed_in(ana, ana_token)
        ana.send_json({"type": "create_challenge", "timeControl": "3+0", "rated": False})
        challenge_id = until(ana, "challenge_created")["challengeId"]
        ana.send_json({"type": "cancel_challenge"})
        cancelled = until(ana, "challenge_cancelled")
        assert cancelled == {
            "type": "challenge_cancelled", "challengeId": challenge_id, "reason": "cancelled",
        }  # fmt: skip
    assert status(env, challenge_id) == "cancelled"


def test_the_link_closes_when_the_creator_leaves(env):
    (ana_token, _) = env.user("ana")
    with env.client.websocket_connect("/ws") as ana:
        signed_in(ana, ana_token)
        ana.send_json({"type": "create_challenge", "timeControl": "3+0", "rated": False})
        challenge_id = until(ana, "challenge_created")["challengeId"]
        assert status(env, challenge_id) == "open"
    for _ in range(50):  # the server notices the closed socket asynchronously
        if status(env, challenge_id) == "cancelled":
            break
        time.sleep(0.02)
    assert status(env, challenge_id) == "cancelled"


def test_creating_a_challenge_cancels_the_seek(env):
    (ana_token, _) = env.user("ana")
    with env.client.websocket_connect("/ws") as ana:
        signed_in(ana, ana_token)
        ana.send_json({"type": "seek", "timeControl": "3+0", "rated": False})
        assert until(ana, "seek_queued")["timeControl"] == "3+0"
        ana.send_json({"type": "create_challenge", "timeControl": "3+0", "rated": False})
        assert until(ana, "seek_cancelled") == {"type": "seek_cancelled"}
        until(ana, "challenge_created")
