from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse

from pawnup.adapters.api.deps import get_runtime
from pawnup.adapters.ws.mapping import game_state
from pawnup.adapters.ws.messages import GameState
from pawnup.domain.pgn import game_to_pgn
from pawnup.runtime import Runtime
from pawnup.services.game_service import GameSnapshot, Seat

router = APIRouter(prefix="/games", tags=["games"])

Rt = Annotated[Runtime, Depends(get_runtime)]


def _snapshot(runtime: Runtime, game_id: str) -> GameSnapshot:
    try:
        snapshot = runtime.games.snapshot(UUID(game_id))
    except ValueError:
        snapshot = None
    if snapshot is None:
        raise HTTPException(404, "no such game")
    return snapshot


def _name(seat: Seat) -> str:
    return seat.username or "Guest"


# Plain `def` endpoints: FastAPI runs them in its thread pool, so the synchronous repositories
# behind them cannot block the event loop.
@router.get("/{game_id}")
def get_game(game_id: str, runtime: Rt) -> GameState:
    """The same game_state the WebSocket sends, so a page can load or refresh a game."""
    return game_state(_snapshot(runtime, game_id))


@router.get("/{game_id}/pgn")
def get_pgn(game_id: str, runtime: Rt) -> PlainTextResponse:
    s = _snapshot(runtime, game_id)
    started = datetime.fromtimestamp(s.started_ms / 1000, UTC) if s.started_ms else None
    pgn = game_to_pgn(
        s.start_fen, [m.uci for m in s.moves], _name(s.white), _name(s.black),
        s.time_control, s.result, s.termination,
        utc_date=started.strftime("%Y.%m.%d") if started else None,
        utc_time=started.strftime("%H:%M:%S") if started else None,
    )  # fmt: skip
    return PlainTextResponse(pgn, media_type="application/x-chess-pgn")
