"""Live Games on the server: moves, clocks, resignation, abandonment, restart recovery.

Plain synchronous code that talks to the database only through ports. Adapters call it from
a thread pool (see adapters/ws/hub.py) and turn the returned events into WebSocket messages.

ASSUMES ONE SERVER INSTANCE: the live games live in this process's memory (Render free runs a
single instance). They are rebuilt from the database by `rehydrate` after a restart.
"""

import logging
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from uuid import UUID, uuid4

from pawnup.domain.clock import Clock, TimeSource
from pawnup.domain.live_game import Color, LiveGame, MoveAccepted, RejectReason
from pawnup.domain.rating_eligibility import Participant, can_play_rated
from pawnup.domain.termination import Result, Termination
from pawnup.domain.time_control import TimeControl
from pawnup.ports import (
    GameRecord,
    GameRepository,
    MoveRecord,
    ParticipantRef,
    RatingChanges,
    UserRepository,
)

# How long a disconnected player has to come back before they lose by Abandonment.
ABANDONMENT_TIMEOUT_MS = 60_000
# A player who has not made their first move this long after it became their turn also
# loses by Abandonment (instead of tying up the opponent for their whole clock).
FIRST_MOVE_TIMEOUT_MS = 60_000


class UnknownGame(Exception):
    pass


class NotAPlayer(Exception):
    pass


@dataclass(frozen=True)
class Seat:
    """One side of a game: a User (username set) or a Guest."""

    participant_id: str  # the token subject: a user id or a guest id
    is_guest: bool
    username: str | None = None

    @property
    def ref(self) -> ParticipantRef:
        if self.is_guest:
            return ParticipantRef(guest_id=self.participant_id)
        return ParticipantRef(user_id=UUID(self.participant_id))


# ---- events returned to the adapter ---------------------------------------------------


@dataclass(frozen=True)
class MovePlayed:
    game_id: UUID
    ply: int
    uci: str
    san: str
    fen: str
    white_ms: int
    black_ms: int
    server_ms: int


@dataclass(frozen=True)
class GameEnded:
    game_id: UUID
    result: Result
    termination: Termination
    rating_changes: RatingChanges | None = None  # None: casual or guest game (R1)


@dataclass(frozen=True)
class PlayerDisconnected:
    game_id: UUID
    color: Color  # the one who left; the opponent is told
    deadline_ms: int


@dataclass(frozen=True)
class PlayerReconnected:
    game_id: UUID
    color: Color


Event = MovePlayed | GameEnded | PlayerDisconnected | PlayerReconnected


@dataclass(frozen=True)
class MoveOutcome:
    events: list[Event]
    rejected: RejectReason | None = None


@dataclass(frozen=True)
class GameSnapshot:
    game_id: UUID
    fen: str
    moves: list[MoveRecord]
    white_ms: int
    black_ms: int
    server_ms: int
    live: bool
    side_to_move: Color
    white: Seat
    black: Seat
    time_control: str
    rated: bool
    result: Result | None
    termination: Termination | None
    start_fen: str
    started_ms: int | None = None  # when the Game started (epoch ms); None if not known


@dataclass(frozen=True)
class FinishedGame:
    """What the ratings session will need once a game is finished."""

    game_id: UUID
    white: ParticipantRef
    black: ParticipantRef
    rated: bool
    time_control: str
    result: Result
    termination: Termination


@dataclass
class LiveSession:
    id: UUID
    white: Seat
    black: Seat
    time_control: str
    rated: bool
    game: LiveGame
    clock: Clock
    moves: list[MoveRecord] = field(default_factory=list)
    turn_started_ms: int = 0
    connected: dict[Color, bool] = field(default_factory=lambda: {c: False for c in Color})
    deadline_ms: dict[Color, int | None] = field(default_factory=lambda: {c: None for c in Color})
    told_opponent: dict[Color, bool] = field(default_factory=lambda: {c: False for c in Color})
    start_fen: str = ""
    started_ms: int | None = None

    def seat(self, color: Color) -> Seat:
        return self.white if color is Color.WHITE else self.black

    def color_of(self, participant_id: str) -> Color | None:
        for color in Color:
            if self.seat(color).participant_id == participant_id:
                return color
        return None


class GameService:
    def __init__(
        self,
        games: GameRepository,
        users: UserRepository,
        time: TimeSource,
        on_finished: Callable[[FinishedGame], RatingChanges | None] | None = None,
    ) -> None:
        self._games = games
        self._users = users
        self._time = time
        self._on_finished = on_finished
        self._live: dict[UUID, LiveSession] = {}

    # ---- starting and recovering games -------------------------------------------------

    def start_game(self, white: Seat, black: Seat, time_control: str, rated: bool) -> UUID:
        """Create the Game row and its Live Game. Rated games need two registered users (R1)."""
        if rated and not all(can_play_rated(Participant(s.is_guest)) for s in (white, black)):
            raise ValueError("a guest cannot play a rated game")
        game = LiveGame()
        record = GameRecord(uuid4(), white.ref, black.ref, time_control, rated, game.fen)
        self._games.create(record)
        self._live[record.id] = self._new_session(record, white, black, game, moves=[])
        return record.id

    def rehydrate(self) -> list[Event]:
        """After a restart: rebuild every live game from its Move rows (see module docstring).
        Clocks restart now (downtime is not charged) and both players get a fresh Abandonment Timeout."""
        events: list[Event] = []
        for record in self._games.live_games():
            session = self._rebuild(record)
            if session.game.is_finished:  # the crash came between the last move and its ending
                events.append(self._end(session))
            else:
                self._live[session.id] = session
        return events

    def _rebuild(self, record: GameRecord) -> LiveSession:
        game = LiveGame(record.start_fen)
        for move in sorted(record.moves, key=lambda m: m.ply):
            if not isinstance(game.apply_move(game.turn, move.uci), MoveAccepted):
                raise RuntimeError(  # noqa: TRY004
                    f"game {record.id}: stored move {move.ply} is not replayable"
                )
        return self._new_session(
            record, self._seat(record.white), self._seat(record.black), game, record.moves
        )

    def _new_session(
        self, record: GameRecord, white: Seat, black: Seat, game: LiveGame, moves: list[MoveRecord]
    ) -> LiveSession:
        now = self._time.now_ms()
        control = TimeControl.parse(record.time_control)
        base_ms = control.base_seconds * 1000
        last = moves[-1] if moves else None
        clock = Clock.restore(
            last.white_clock_ms if last else base_ms,
            last.black_clock_ms if last else base_ms,
            control.increment_seconds * 1000,
            self._time,
            running=game.turn,
        )
        session = LiveSession(
            record.id, white, black, record.time_control, record.rated, game, clock,
            moves=list(moves), turn_started_ms=now, start_fen=record.start_fen,
            started_ms=_epoch_ms(record.started_at) if record.started_at else now,
        )  # fmt: skip
        for color in Color:  # nobody is connected yet: everyone gets a fresh Abandonment Timeout
            session.deadline_ms[color] = now + ABANDONMENT_TIMEOUT_MS
        return session

    def _seat(self, ref: ParticipantRef) -> Seat:
        if ref.guest_id is not None:
            return Seat(ref.guest_id, True)
        assert ref.user_id is not None
        user = self._users.get(ref.user_id)
        return Seat(str(ref.user_id), False, user.username if user else None)

    # ---- reading ------------------------------------------------------------------------

    def live_game_ids(self) -> list[UUID]:
        return list(self._live)

    def active_game_id(self, participant_id: str) -> UUID | None:
        for session in self._live.values():
            if session.color_of(participant_id) is not None:
                return session.id
        return None

    def color_of(self, game_id: UUID, participant_id: str) -> Color:
        color = self._session(game_id).color_of(participant_id)
        if color is None:
            raise NotAPlayer(participant_id)
        return color

    def snapshot(self, game_id: UUID) -> GameSnapshot | None:
        """The game as it is now: from memory if live, from the database if finished."""
        session = self._live.get(game_id)
        if session:
            return self._snapshot(session)
        record = self._games.get(game_id)
        if record is None:
            return None
        game = LiveGame(record.start_fen)
        for move in record.moves:
            game.apply_move(game.turn, move.uci)
        last = record.moves[-1] if record.moves else None
        base_ms = TimeControl.parse(record.time_control).base_seconds * 1000
        return GameSnapshot(
            record.id, game.fen, record.moves,
            last.white_clock_ms if last else base_ms, last.black_clock_ms if last else base_ms,
            self._time.now_ms(), record.status == "live", game.turn,
            self._seat(record.white), self._seat(record.black),
            record.time_control, record.rated, record.result, record.termination, record.start_fen,
            _epoch_ms(record.started_at) if record.started_at else None,
        )  # fmt: skip

    def _snapshot(self, s: LiveSession) -> GameSnapshot:
        return GameSnapshot(
            s.id, s.game.fen, list(s.moves),
            s.clock.remaining_ms(Color.WHITE), s.clock.remaining_ms(Color.BLACK),
            self._time.now_ms(), not s.game.is_finished, s.game.turn,
            s.white, s.black, s.time_control, s.rated, s.game.result, s.game.termination,
            s.start_fen, s.started_ms,
        )  # fmt: skip

    def tell_absence(self, game_id: UUID, receiver: Color) -> int | None:
        """For a player who just joined: the deadline of their opponent if the opponent is not
        connected. Remembers that the opponent was reported absent, so that their arrival is
        announced with PlayerReconnected."""
        deadline = self.disconnected_until(game_id, receiver.opponent)
        if deadline is not None:
            self._live[game_id].told_opponent[receiver.opponent] = True
        return deadline

    def disconnected_until(self, game_id: UUID, color: Color) -> int | None:
        """The abandonment deadline of `color` if they are not connected right now."""
        session = self._live.get(game_id)
        if session is None or session.connected[color]:
            return None
        return session.deadline_ms[color]

    # ---- playing --------------------------------------------------------------------------

    def play_move(self, game_id: UUID, participant_id: str, uci: str) -> MoveOutcome:
        """Rule R2 is decided by LiveGame.apply_move; this saves and reports the result."""
        if self._already_finished(game_id):
            return MoveOutcome([], RejectReason.GAME_FINISHED)
        session = self._session(game_id)
        color = self.color_of(game_id, participant_id)
        events = self.check_game(game_id)  # a move that arrives after the flag is too late
        if session.game.is_finished:
            return MoveOutcome(events, RejectReason.GAME_FINISHED)
        outcome = session.game.apply_move(color, uci)
        if not isinstance(outcome, MoveAccepted):
            return MoveOutcome(events, outcome.reason)

        session.clock.press(color)
        record = MoveRecord(
            len(session.moves) + 1,
            outcome.uci,
            outcome.san,
            session.clock.remaining_ms(Color.WHITE),
            session.clock.remaining_ms(Color.BLACK),
        )
        ending = (
            (session.game.result, session.game.termination) if session.game.is_finished else None
        )
        self._save(session, lambda: self._games.append_move(session.id, record, ending))
        session.moves.append(record)
        session.turn_started_ms = self._time.now_ms()
        events.append(
            MovePlayed(
                session.id, record.ply, record.uci, record.san, outcome.fen,
                record.white_clock_ms, record.black_clock_ms, session.turn_started_ms,
            )
        )  # fmt: skip
        if ending:
            events.append(self._after_ending(session))
        return MoveOutcome(events)

    def resign(self, game_id: UUID, participant_id: str) -> list[Event]:
        if self._already_finished(game_id):
            return []
        session = self._session(game_id)
        color = self.color_of(game_id, participant_id)
        events = self.check_game(game_id)
        if not session.game.is_finished:
            session.game.resign(color)
            events.append(self._end(session))
        return events

    # ---- time and connection --------------------------------------------------------------

    def check_game(self, game_id: UUID) -> list[Event]:
        """The deadline check: flag-fall (R5), first-move timeout, abandonment. Called on every
        message and from the periodic tick. Timers only trigger this; the truth is the time from
        the TimeSource compared with the Clock and the saved deadlines."""
        session = self._live.get(game_id)
        if session is None or session.game.is_finished:
            return []
        now = self._time.now_ms()
        game = session.game
        flagged = session.clock.flagged()
        if flagged is not None:
            game.flag(flagged)
        elif len(session.moves) < 2 and now - session.turn_started_ms >= FIRST_MOVE_TIMEOUT_MS:
            game.abandon(game.turn)
        else:
            for color in Color:
                deadline = session.deadline_ms[color]
                gone = not session.connected[color]
                # If both players are gone nobody wins by abandonment: the clock decides.
                if (
                    gone
                    and deadline is not None
                    and now >= deadline
                    and session.connected[color.opponent]
                ):
                    game.abandon(color)
        return [self._end(session)] if game.is_finished else []

    def player_connected(self, game_id: UUID, participant_id: str) -> list[Event]:
        session = self._session(game_id)
        color = self.color_of(game_id, participant_id)
        session.connected[color] = True
        session.deadline_ms[color] = None
        events: list[Event] = []
        if session.told_opponent[color]:
            session.told_opponent[color] = False
            events.append(PlayerReconnected(session.id, color))
        return events + self.check_game(game_id)

    def player_disconnected(self, game_id: UUID, color: Color) -> list[Event]:
        session = self._live.get(game_id)
        if session is None or session.game.is_finished or not session.connected[color]:
            return []
        session.connected[color] = False
        deadline = self._time.now_ms() + ABANDONMENT_TIMEOUT_MS
        session.deadline_ms[color] = deadline
        session.told_opponent[color] = True
        return [PlayerDisconnected(session.id, color, deadline)]

    # ---- finishing ------------------------------------------------------------------------

    def _end(self, session: LiveSession) -> GameEnded:
        """The game just finished in memory: save the Result and Termination (R4)."""
        game = session.game
        assert game.result is not None and game.termination is not None
        self._save(session, lambda: self._games.finish(session.id, game.result, game.termination))
        return self._after_ending(session)

    def _after_ending(self, session: LiveSession) -> GameEnded:
        game = session.game
        assert game.result is not None and game.termination is not None
        session.clock.stop()
        self._live.pop(session.id, None)
        changes = None
        if self._on_finished:  # the rating service: R1 decides whether ratings change
            finished = FinishedGame(
                session.id, session.white.ref, session.black.ref, session.rated,
                session.time_control, game.result, game.termination,
            )  # fmt: skip
            try:
                changes = self._on_finished(finished)
            except Exception:  # the game is over and saved; ratings are retried at the next start
                logging.getLogger(__name__).exception("applying ratings failed for %s", session.id)
        return GameEnded(session.id, game.result, game.termination, changes)

    def _save(self, session: LiveSession, write: Callable[[], None]) -> None:
        """Run a database write. If it fails, memory has moved ahead of the database, so throw
        the in-memory game away and rebuild it from what was really saved."""
        try:
            write()
        except Exception:
            record = self._games.get(session.id)
            if record is not None and record.status == "live":
                self._live[session.id] = self._rebuild(record)
            raise

    def _already_finished(self, game_id: UUID) -> bool:
        """Finished games leave memory, so a late move for one must be recognised from the DB."""
        if game_id in self._live:
            return False
        record = self._games.get(game_id)
        return record is not None and record.status == "finished"

    def _session(self, game_id: UUID) -> LiveSession:
        session = self._live.get(game_id)
        if session is None:
            raise UnknownGame(game_id)
        return session


def _epoch_ms(moment: datetime) -> int:
    return int(moment.timestamp() * 1000)
