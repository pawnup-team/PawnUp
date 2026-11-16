"""Rule R4: every finished game has exactly one Result and one Termination, and they agree."""

import json
from pathlib import Path

import pytest

from pawnup.domain.live_game import Color, LiveGame, MoveAccepted
from pawnup.domain.termination import Result, Termination

FIXTURE = Path(__file__).resolve().parents[3] / "shared" / "fixtures" / "terminations.json"
CASES = json.loads(FIXTURE.read_text())["cases"]

DRAWN = {
    Termination.STALEMATE,
    Termination.INSUFFICIENT_MATERIAL,
    Termination.THREEFOLD_REPETITION,
    Termination.FIFTY_MOVE_RULE,
    Termination.AGREEMENT,
}


def agrees(result: Result, termination: Termination) -> bool:
    return (result is Result.DRAW) == (termination in DRAWN)


def play_case(case) -> LiveGame:
    game = LiveGame(case.get("fen"))
    for uci in case.get("moves", []):
        assert isinstance(game.apply_move(game.turn, uci), MoveAccepted), uci
    event = case.get("event")
    if event and event["type"] == "resign":
        game.resign(Color(event["color"]))
    elif event and event["type"] == "timeout":
        game.flag(Color(event["color"]))
    return game


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_live_game_ends_as_the_fixture_says(case):
    game = play_case(case)
    if case["result"] is None:
        assert not game.is_finished
        assert game.result is None and game.termination is None
        return
    assert game.is_finished
    assert game.result == Result(case["result"])
    assert game.termination == Termination(case["termination"])
    assert agrees(game.result, game.termination)


@pytest.mark.parametrize("case", [c for c in CASES if c["result"]], ids=lambda c: c["name"])
def test_a_finished_game_keeps_its_first_result_and_termination(case):
    game = play_case(case)
    before = (game.result, game.termination)
    game.resign(Color.WHITE)
    game.flag(Color.BLACK)
    game.abandon(Color.WHITE)
    assert (game.result, game.termination) == before
