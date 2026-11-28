"""Turn service results into contract messages (adapters/ws/messages.py)."""

from pawnup.adapters.ws import messages as m
from pawnup.domain.live_game import Color
from pawnup.services.game_service import GameSnapshot, Seat


def participant_info(seat: Seat) -> m.ParticipantInfo:
    return m.ParticipantInfo(id=seat.participant_id, isGuest=seat.is_guest, username=seat.username)


def game_state(snapshot: GameSnapshot, receiver: Color | None = None) -> m.GameState:
    return m.GameState(
        gameId=str(snapshot.game_id),
        fen=snapshot.fen,
        moves=[m.MoveInfo(ply=x.ply, uci=x.uci, san=x.san) for x in snapshot.moves],
        clock=m.ClockMs(white=snapshot.white_ms, black=snapshot.black_ms),
        serverTime=snapshot.server_ms,
        status="live" if snapshot.live else "finished",
        sideToMove=snapshot.side_to_move.value,
        players=m.Players(white=participant_info(snapshot.white), black=participant_info(snapshot.black)),
        timeControl=snapshot.time_control,
        rated=snapshot.rated,
        result=snapshot.result.value if snapshot.result else None,
        termination=snapshot.termination.value if snapshot.termination else None,
        color=receiver.value if receiver else None,
    )  # fmt: skip
