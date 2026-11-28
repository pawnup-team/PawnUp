import io

import chess.pgn
import pytest

from pawnup.domain.pgn import describe_termination, game_to_pgn
from pawnup.domain.termination import Result, Termination
from pawnup.services.game_service import Seat
from tests.ws.conftest import env  # noqa: F401  (the fixture: whole backend on fakes)


def play(env, moves, finish=None):  # noqa: F811
    """A game between registered ana (White) and a guest, played through the service."""
    _, ana = env.user("ana")
    guest = Seat("guest-b", True)
    games = env.runtime.games
    game_id = games.start_game(ana, guest, "5+3", rated=False)
    for i, uci in enumerate(moves):
        games.play_move(game_id, (ana, guest)[i % 2].participant_id, uci)
    if finish == "resign":
        games.resign(game_id, guest.participant_id)
    return str(game_id)


def test_get_game_returns_the_same_state_the_socket_sends(env):  # noqa: F811
    game_id = play(env, ["e2e4", "e7e5"])
    body = env.client.get(f"/games/{game_id}").json()
    assert body["type"] == "game_state" and body["gameId"] == game_id
    assert [m["san"] for m in body["moves"]] == ["e4", "e5"]
    assert body["status"] == "live" and body["sideToMove"] == "w"
    assert body["players"]["white"]["username"] == "ana"
    assert body["players"]["black"]["isGuest"] is True
    assert body["clock"] == {"white": 303_000, "black": 303_000}
    assert body["color"] is None  # REST has no receiver


def test_a_finished_game_is_read_from_the_database(env):  # noqa: F811
    game_id = play(env, ["e2e4"], finish="resign")
    body = env.client.get(f"/games/{game_id}").json()
    assert (body["status"], body["result"], body["termination"]) == (
        "finished", "1-0", "resignation",
    )  # fmt: skip
    assert body["fen"].startswith("rnbqkbnr/pppppppp/8/8/4P3")


@pytest.mark.parametrize("path", ["/games/{}", "/games/{}/pgn"])
@pytest.mark.parametrize("bad_id", ["7b4e3b0e-0000-4000-8000-000000000000", "not-a-uuid"])
def test_an_unknown_game_is_a_404(env, path, bad_id):  # noqa: F811
    assert env.client.get(path.format(bad_id)).status_code == 404


def test_the_pgn_of_a_finished_game_has_the_pawnup_headers(env):  # noqa: F811
    game_id = play(env, ["e2e4", "e7e5", "g1f3"], finish="resign")
    response = env.client.get(f"/games/{game_id}/pgn")
    assert response.status_code == 200
    game = chess.pgn.read_game(io.StringIO(response.text))
    expected = {
        "Event": "PawnUp Game", "Site": "PawnUp", "White": "ana", "Black": "Guest",
        "Result": "1-0", "Termination": "ana won by resignation", "TimeControl": "300+3",
    }  # fmt: skip
    assert {k: game.headers[k] for k in expected} == expected
    assert [m.uci() for m in game.mainline_moves()] == ["e2e4", "e7e5", "g1f3"]


def test_the_pgn_of_a_live_game_has_result_star_and_no_termination(env):  # noqa: F811
    game_id = play(env, ["d2d4"])
    game = chess.pgn.read_game(io.StringIO(env.client.get(f"/games/{game_id}/pgn").text))
    assert game.headers["Result"] == "*" and "Termination" not in game.headers


def test_describe_termination_uses_the_frontend_wording():
    assert (
        describe_termination(Result.BLACK_WINS, Termination.CHECKMATE, "A", "B")
        == "B won by checkmate"
    )
    assert describe_termination(Result.WHITE_WINS, Termination.TIMEOUT, "A", "B") == "A won on time"
    assert (
        describe_termination(Result.WHITE_WINS, Termination.ABANDONMENT, "A", "B")
        == "A won by abandonment"
    )
    assert describe_termination(Result.DRAW, Termination.STALEMATE, "A", "B") == "Draw by stalemate"


def test_two_players_with_the_same_name_are_told_apart_by_color():
    assert (
        describe_termination(Result.BLACK_WINS, Termination.RESIGNATION, "Guest", "Guest")
        == "Black won by resignation"
    )
    assert (
        describe_termination(Result.WHITE_WINS, Termination.TIMEOUT, "Guest", "Guest")
        == "White won on time"
    )
    assert (
        describe_termination(Result.WHITE_WINS, Termination.CHECKMATE, "ana", "Guest")
        == "ana won by checkmate"
    )


def test_the_pgn_of_two_guests_names_the_winner_by_color(env):  # noqa: F811
    games = env.runtime.games
    first, second = Seat("g-1", True), Seat("g-2", True)
    game_id = games.start_game(first, second, "3+0", rated=False)
    games.resign(game_id, second.participant_id)
    pgn = env.client.get(f"/games/{game_id}/pgn").text
    assert '[Termination "White won by resignation"]' in pgn and '[White "Guest"]' in pgn


def test_the_pgn_is_dated_in_utc_when_the_start_is_known():
    pgn = game_to_pgn(
        "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", ["e2e4"], "A", "B", "3+0",
        None, None, utc_date="2026.11.28", utc_time="14:05:09",
    )  # fmt: skip
    game = chess.pgn.read_game(io.StringIO(pgn))
    assert (game.headers["Date"], game.headers["UTCDate"], game.headers["UTCTime"]) == (
        "2026.11.28", "2026.11.28", "14:05:09",
    )  # fmt: skip


def test_without_a_start_the_pgn_date_stays_unknown():
    pgn = game_to_pgn(chess.STARTING_FEN, [], "A", "B", "3+0", None, None)
    assert '[Date "????.??.??"]' in pgn and "UTCDate" not in pgn


def test_a_live_games_pgn_is_dated_from_when_it_started(env):  # noqa: F811
    game_id = play(env, ["d2d4"])  # the fake clock reads 1_000_000 ms after the epoch
    game = chess.pgn.read_game(io.StringIO(env.client.get(f"/games/{game_id}/pgn").text))
    assert (game.headers["Date"], game.headers["UTCTime"]) == ("1970.01.01", "00:16:40")


def test_a_game_from_a_custom_position_gets_fen_headers():
    fen = "4k3/8/8/8/8/8/8/R3K3 w - - 0 1"
    pgn = game_to_pgn(fen, ["a1a8"], "A", "B", "5+0", None, None)
    assert f'[FEN "{fen}"]' in pgn and '[SetUp "1"]' in pgn
    assert '[TimeControl "300+0"]' in pgn


def test_the_api_still_speaks_minutes_plus_seconds(env):  # noqa: F811
    game_id = play(env, [])
    assert env.client.get(f"/games/{game_id}").json()["timeControl"] == "5+3"
