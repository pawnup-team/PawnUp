"""The WebSocket side of Live Games: which sockets are in which game, and what to send them.

ASSUMES ONE SERVER INSTANCE (Render free). The sockets, the per-game locks and the games
themselves live in this process's memory; a restart drops the sockets and the games are rebuilt
from the database (GameService.rehydrate) when the players reconnect.
"""

import asyncio
import logging
from dataclasses import dataclass, field
from uuid import UUID

from fastapi import WebSocket
from starlette.concurrency import run_in_threadpool

from pawnup.adapters.ws import messages as m
from pawnup.adapters.ws.mapping import game_state, participant_info
from pawnup.domain.clock import TimeSource
from pawnup.domain.live_game import Color
from pawnup.services.challenge_service import ChallengeRejected, ChallengeService, Closed
from pawnup.services.game_service import (
    Event,
    GameEnded,
    GameService,
    GameSnapshot,
    MovePlayed,
    NotAPlayer,
    PlayerDisconnected,
    PlayerReconnected,
    Seat,
    UnknownGame,
)
from pawnup.services.matchmaking_service import Match, Matchmaking, SeekRejected

log = logging.getLogger("pawnup.ws")


@dataclass(eq=False)
class Connection:
    """One authenticated socket. A participant may have several (tabs)."""

    ws: WebSocket
    seat: Seat
    joined: dict[UUID, Color] = field(default_factory=dict)  # games this socket is in


async def in_thread(fn, *args):
    """Run a synchronous service call in a thread pool.

    The repositories behind the services are synchronous. Called directly from an async handler,
    one slow query (Neon can take hundreds of ms) would block the event loop and freeze every
    other live game, so every service call that may touch the database goes through here.
    """
    return await run_in_threadpool(fn, *args)


class Hub:
    def __init__(
        self,
        games: GameService,
        matchmaking: Matchmaking,
        challenges: ChallengeService,
        time: TimeSource,
    ) -> None:
        self._games = games
        self._time = time
        self._matchmaking = matchmaking
        self._challenges = challenges
        self._by_participant: dict[str, set[Connection]] = {}
        self._rooms: dict[UUID, dict[Color, set[Connection]]] = {}
        self._locks: dict[UUID, asyncio.Lock] = {}  # moves for one game are applied one at a time
        self._queue_lock = asyncio.Lock()  # Seeks and Challenges: who starts which game
        self._seek_owner: dict[str, Connection] = {}

    # ---- lifecycle --------------------------------------------------------------------------

    async def startup(self) -> None:
        """Rebuild the live games after a restart. Nobody is connected yet, so nothing to send."""
        await in_thread(self._games.rehydrate)

    async def run_ticker(self, interval_s: float = 1.0) -> None:
        """The periodic trigger: pairing (Rating Windows widen) and deadline checks (flag-fall,
        abandonment). It only triggers the checks; they compare TimeSource times."""
        while True:
            await asyncio.sleep(interval_s)
            try:
                await self.tick()
            except Exception:
                log.exception("tick failed")

    async def tick(self) -> None:
        async with self._queue_lock:
            matches = await in_thread(self._matchmaking.tick)
            closed = self._challenges.games_started(matches) + self._challenges.expire()
        await self._announce(matches)
        await self._tell_closed(closed)
        for game_id in self._games.live_game_ids():
            async with self._lock(game_id):
                await self._broadcast(await in_thread(self._games.check_game, game_id))

    async def connect(self, conn: Connection) -> None:
        self._by_participant.setdefault(conn.seat.participant_id, set()).add(conn)
        active = self._games.active_game_id(conn.seat.participant_id)  # memory only, no DB
        await self._send(
            conn,
            m.AuthOk(
                participant=participant_info(conn.seat),
                activeGameId=str(active) if active else None,
            ),
        )

    async def disconnect(self, conn: Connection) -> None:
        pid = conn.seat.participant_id
        conns = self._by_participant.get(pid, set())
        conns.discard(conn)
        if not conns:  # their last socket: an open Challenge needs its creator present
            self._by_participant.pop(pid, None)
            async with self._queue_lock:
                self._challenges.cancel(pid, "creator_left")
        if self._seek_owner.get(pid) is conn:  # the socket that asked is gone: drop the Seek
            del self._seek_owner[pid]
            async with self._queue_lock:
                self._matchmaking.cancel(pid)
        for game_id, color in list(conn.joined.items()):
            async with self._lock(game_id):
                room = self._rooms.get(game_id, {}).get(color, set())
                room.discard(conn)
                if not room:  # no socket of this player is left: the Abandonment clock starts
                    await self._broadcast(
                        await in_thread(self._games.player_disconnected, game_id, color)
                    )
        conn.joined.clear()

    # ---- client messages --------------------------------------------------------------------

    async def handle(self, conn: Connection, message: m.Message) -> None:
        match message:
            case m.Ping():
                await self._send(conn, m.Pong(serverTime=self._time.now_ms()))
            case m.Seek():
                await self._seek(conn, message)
            case m.CancelSeek():
                async with self._queue_lock:
                    self._matchmaking.cancel(conn.seat.participant_id)
                self._seek_owner.pop(conn.seat.participant_id, None)
                await self._send(conn, m.SeekCancelled())
            case m.JoinGame():
                await self._join(conn, message.gameId)
            case m.MoveRequest():
                await self._in_game(conn, message.gameId, self._move, message.uci)
            case m.Resign():
                await self._in_game(conn, message.gameId, self._resign)
            case m.CreateChallenge():
                await self._create_challenge(conn, message)
            case m.CancelChallenge():
                async with self._queue_lock:
                    closed = self._challenges.cancel(conn.seat.participant_id)
                await self._tell_closed(closed)
            case m.AcceptChallenge():
                await self._accept_challenge(conn, message.challengeId)
            case _:
                await self.send_error(conn, "bad_message", "Unexpected message")

    async def _seek(self, conn: Connection, message: m.Seek) -> None:
        pid = conn.seat.participant_id
        try:
            async with self._queue_lock:
                matches = await in_thread(
                    self._matchmaking.seek, conn.seat, message.timeControl, message.rated
                )
        except SeekRejected as rejected:
            return await self.send_error(conn, rejected.code, rejected.message)
        if self._matchmaking.is_seeking(pid):
            self._seek_owner[pid] = conn
            await self._send(
                conn, m.SeekQueued(timeControl=message.timeControl, rated=message.rated)
            )
        await self._announce(matches)

    async def _create_challenge(self, conn: Connection, message: m.CreateChallenge) -> None:
        pid = conn.seat.participant_id
        try:
            async with self._queue_lock:
                challenge, closed = self._challenges.create(
                    conn.seat, message.timeControl, message.rated
                )
        except ChallengeRejected as rejected:
            return await self.send_error(conn, rejected.code, rejected.message)
        await self._tell_closed(closed)
        if self._seek_owner.pop(pid, None):  # the Challenge replaced their Seek
            await self._send_all(self._by_participant.get(pid, ()), m.SeekCancelled())
        created = m.ChallengeCreated(
            challengeId=challenge.id, timeControl=message.timeControl, rated=message.rated
        )
        await self._send_all(self._by_participant.get(pid, ()), created)

    async def _accept_challenge(self, conn: Connection, challenge_id: str) -> None:
        try:
            async with self._queue_lock:  # held across the game start: one accept wins
                accepted = await in_thread(self._challenges.accept, conn.seat, challenge_id)
        except ChallengeRejected as rejected:
            return await self.send_error(conn, rejected.code, rejected.message)
        await self._announce([accepted.match])
        await self._tell_closed(accepted.closed)

    async def _tell_closed(self, closed: list[Closed]) -> None:
        for c in closed:
            message = m.ChallengeCancelled(challengeId=c.challenge_id, reason=c.reason)
            await self._send_all(self._by_participant.get(c.creator_id, ()), message)

    async def _announce(self, matches: list[Match]) -> None:
        """Send game_start to every socket of both players and put them in the game's room."""
        for match in matches:
            snapshot = await in_thread(self._games.snapshot, match.game_id)
            assert snapshot is not None
            for color, seat in ((Color.WHITE, match.white), (Color.BLACK, match.black)):
                self._seek_owner.pop(seat.participant_id, None)
                for conn in list(self._by_participant.get(seat.participant_id, ())):
                    self._enter(conn, match.game_id, color)
                    await self._send(
                        conn,
                        m.GameStart(
                            gameId=str(match.game_id),
                            color=color.value,
                            game=game_state(snapshot, color),
                        ),
                    )
                if self._by_participant.get(seat.participant_id):
                    async with self._lock(match.game_id):
                        events = await in_thread(
                            self._games.player_connected, match.game_id, seat.participant_id
                        )
                        await self._broadcast(events)

    async def _join(self, conn: Connection, raw_id: str) -> None:
        """Join (also the Reconnection after a dropped connection): answered with the full game_state."""
        game_id = self._parse_id(raw_id)
        if game_id is None:
            return await self.send_error(conn, "bad_game_id", "Not a game id")
        pid = conn.seat.participant_id
        async with self._lock(game_id):
            snapshot = await in_thread(self._games.snapshot, game_id)
            if snapshot is None:
                return await self.send_error(conn, "unknown_game", "No such game")
            color = self._color_in(snapshot, pid)
            if color is None:
                return await self.send_error(conn, "not_a_player", "You are not playing this game")
            if snapshot.live:
                self._enter(conn, game_id, color)
                await self._broadcast(await in_thread(self._games.player_connected, game_id, pid))
                snapshot = await in_thread(self._games.snapshot, game_id)  # may have just ended
                assert snapshot is not None
            await self._send(conn, game_state(snapshot, color))
            if snapshot.live:
                until = self._games.tell_absence(game_id, color)
                if until is not None:
                    await self._send(
                        conn, m.OpponentDisconnected(gameId=raw_id, abandonmentDeadline=until)
                    )

    async def _in_game(self, conn: Connection, raw_id: str, action, *args) -> None:
        game_id = self._parse_id(raw_id)
        if game_id is None:
            return await self.send_error(conn, "bad_game_id", "Not a game id")
        async with self._lock(game_id):
            try:
                await action(conn, game_id, *args)
            except UnknownGame:
                await self.send_error(conn, "unknown_game", "No such live game")
            except NotAPlayer:
                await self.send_error(conn, "not_a_player", "You are not playing this game")

    async def _move(self, conn: Connection, game_id: UUID, uci: str) -> None:
        outcome = await in_thread(self._games.play_move, game_id, conn.seat.participant_id, uci)
        await self._broadcast(outcome.events)
        if outcome.rejected:
            await self._send(
                conn, m.MoveRejected(gameId=str(game_id), reason=outcome.rejected.value)
            )

    async def _resign(self, conn: Connection, game_id: UUID) -> None:
        await self._broadcast(
            await in_thread(self._games.resign, game_id, conn.seat.participant_id)
        )

    # ---- sending ----------------------------------------------------------------------------

    async def _broadcast(self, events: list[Event]) -> None:
        for event in events:
            room = self._rooms.get(event.game_id, {})
            everyone = [c for color in Color for c in room.get(color, ())]
            gid = str(event.game_id)
            match event:
                case MovePlayed():
                    message = m.MovePlayed(
                        gameId=gid, ply=event.ply, uci=event.uci, san=event.san, fen=event.fen,
                        clock=m.ClockMs(white=event.white_ms, black=event.black_ms),
                        serverTime=event.server_ms,
                    )  # fmt: skip
                    await self._send_all(everyone, message)
                case GameEnded():
                    changes = event.rating_changes
                    over = m.GameOver(
                        gameId=gid, result=event.result.value, termination=event.termination.value,
                        ratingChanges=changes and m.RatingChanges.model_validate(
                            changes, from_attributes=True
                        ),
                    )  # fmt: skip
                    await self._send_all(everyone, over)
                    self._close_room(event.game_id)
                case PlayerDisconnected():
                    left = m.OpponentDisconnected(gameId=gid, abandonmentDeadline=event.deadline_ms)
                    await self._send_all(room.get(event.color.opponent, ()), left)
                case PlayerReconnected():
                    back = m.OpponentReconnected(gameId=gid)
                    await self._send_all(room.get(event.color.opponent, ()), back)

    async def _send_all(self, conns, message: m.Message) -> None:
        for conn in list(conns):
            await self._send(conn, message)

    async def _send(self, conn: Connection, message: m.Message) -> None:
        try:
            await conn.ws.send_text(message.model_dump_json())
        except Exception:  # a dead socket: its receive loop will see the disconnect
            log.debug("send failed", exc_info=True)

    async def send_error(self, conn: Connection, code: str, text: str) -> None:
        await self._send(conn, m.ErrorMessage(code=code, message=text))

    # ---- rooms ------------------------------------------------------------------------------

    def _enter(self, conn: Connection, game_id: UUID, color: Color) -> None:
        self._rooms.setdefault(game_id, {c: set() for c in Color})[color].add(conn)
        conn.joined[game_id] = color

    def _close_room(self, game_id: UUID) -> None:
        for color_conns in self._rooms.pop(game_id, {}).values():
            for conn in color_conns:
                conn.joined.pop(game_id, None)
        self._locks.pop(game_id, None)

    def _lock(self, game_id: UUID) -> asyncio.Lock:
        return self._locks.setdefault(game_id, asyncio.Lock())

    @staticmethod
    def _color_in(snapshot: GameSnapshot, participant_id: str) -> Color | None:
        if snapshot.white.participant_id == participant_id:
            return Color.WHITE
        if snapshot.black.participant_id == participant_id:
            return Color.BLACK
        return None

    @staticmethod
    def _parse_id(raw: str) -> UUID | None:
        try:
            return UUID(raw)
        except ValueError:
            return None
