"""The /ws endpoint. The first message must be `auth` carrying the bearer token (never in the
URL: URLs end up in logs); after that every message goes to the Hub."""

import asyncio
import logging
from uuid import UUID

from fastapi import WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from pawnup.adapters.auth.security import InvalidToken, read_token
from pawnup.adapters.ws import messages as m
from pawnup.adapters.ws.hub import Connection, Hub, in_thread
from pawnup.ports import UserRepository
from pawnup.services.game_service import Seat

log = logging.getLogger("pawnup.ws")

AUTH_TIMEOUT_S = 5
CLOSE_UNAUTHORISED = 4401  # application close codes live in 4000-4999


async def _refuse(ws: WebSocket, code: str, text: str) -> None:
    await ws.send_text(m.ErrorMessage(code=code, message=text).model_dump_json())
    await ws.close(CLOSE_UNAUTHORISED)


async def _authenticate(ws: WebSocket, users: UserRepository, jwt_secret: str) -> Seat | None:
    """Reuses the REST token reader. Returns None after closing the socket with an error."""
    try:
        first = await asyncio.wait_for(ws.receive_text(), AUTH_TIMEOUT_S)
        message = m.client_message.validate_json(first)
    except TimeoutError:
        await _refuse(ws, "auth_timeout", f"Send auth within {AUTH_TIMEOUT_S} seconds")
        return None
    except ValidationError:
        await _refuse(ws, "auth_required", "The first message must be auth")
        return None
    if not isinstance(message, m.Auth):
        await _refuse(ws, "auth_required", "The first message must be auth")
        return None
    try:
        who = read_token(jwt_secret, message.token)
    except InvalidToken:
        await _refuse(ws, "invalid_token", "Invalid or expired token")
        return None
    if who.is_guest:
        return Seat(who.id, True)
    try:
        user = await in_thread(users.get, UUID(who.id))
    except ValueError:
        user = None
    if user is None:
        await _refuse(ws, "invalid_token", "No such user")
        return None
    return Seat(who.id, False, user.username)


async def serve(ws: WebSocket, hub: Hub, users: UserRepository, jwt_secret: str) -> None:
    await ws.accept()
    seat = await _authenticate(ws, users, jwt_secret)
    if seat is None:
        return
    conn = Connection(ws, seat)
    await hub.connect(conn)
    try:
        while True:
            raw = await ws.receive_text()
            try:
                message = m.client_message.validate_json(raw)
            except ValidationError:
                await hub.send_error(conn, "bad_message", "Not a valid message")
                continue
            if isinstance(message, m.Auth):
                await hub.send_error(conn, "already_authenticated", "Already signed in")
                continue
            try:
                await hub.handle(conn, message)
            except Exception:
                log.exception("handling %s failed", message.type)
                await hub.send_error(conn, "server_error", "Something went wrong")
    except WebSocketDisconnect:
        pass
    finally:
        await hub.disconnect(conn)
