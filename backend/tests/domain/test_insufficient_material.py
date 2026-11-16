import json
from pathlib import Path

import chess
import pytest

from pawnup.domain.insufficient_material import can_still_mate

FIXTURE = Path(__file__).resolve().parents[3] / "shared" / "fixtures" / "insufficient_material.json"
CASES = json.loads(FIXTURE.read_text())["cases"]


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_each_side_matches_fixture(case):
    board = chess.Board(case["fen"])
    assert can_still_mate(board, chess.WHITE) == case["white_can_mate"]
    assert can_still_mate(board, chess.BLACK) == case["black_can_mate"]
