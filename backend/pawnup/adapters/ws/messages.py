"""The WebSocket contract: every message the client and server may send, as pydantic models.

Every message is a JSON object with a `type`. The frontend is built against this module.
Colors are "w" / "b" (UL: Color). Times are milliseconds. Results are "1-0", "0-1",
"1/2-1/2". Terminations are the UL Termination values ("checkmate", "timeout", ...).
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

# Clients send `ping` this often during a game; Render counts WebSocket messages as traffic and
# would otherwise put an idle instance to sleep. The frontend mirrors this value.
PING_INTERVAL_MS = 25_000


class Message(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---- shared pieces -------------------------------------------------------------------


class ParticipantInfo(BaseModel):
    """A User (isGuest false, has a username) or a Guest (isGuest true, no username)."""

    id: str
    isGuest: bool
    username: str | None = None


class ClockMs(BaseModel):
    white: int
    black: int


class Players(BaseModel):
    white: ParticipantInfo
    black: ParticipantInfo


class MoveInfo(BaseModel):
    ply: int  # 1 = White's first move
    uci: str
    san: str


# ---- client -> server ----------------------------------------------------------------


class Auth(Message):
    type: Literal["auth"] = "auth"
    token: str


class Seek(Message):
    """Ask to be paired. `timeControl` must be on the Lobby list (LOBBY_TIME_CONTROLS in domain/time_control.py)."""

    type: Literal["seek"] = "seek"
    timeControl: str
    rated: bool = False


class CancelSeek(Message):
    type: Literal["cancel_seek"] = "cancel_seek"


class JoinGame(Message):
    """Also how a player reconnects: answered with the full game_state."""

    type: Literal["join_game"] = "join_game"
    gameId: str


class MoveRequest(Message):
    type: Literal["move"] = "move"
    gameId: str
    uci: str


class Resign(Message):
    type: Literal["resign"] = "resign"
    gameId: str


class Ping(Message):
    type: Literal["ping"] = "ping"


class CreateChallenge(Message):
    """Open a Challenge link for a friend. Replaces your earlier Challenge and cancels your Seek."""

    type: Literal["create_challenge"] = "create_challenge"
    timeControl: str
    rated: bool = False


class CancelChallenge(Message):
    type: Literal["cancel_challenge"] = "cancel_challenge"


class AcceptChallenge(Message):
    type: Literal["accept_challenge"] = "accept_challenge"
    challengeId: str


ClientMessage = Annotated[
    Auth
    | Seek
    | CancelSeek
    | JoinGame
    | MoveRequest
    | Resign
    | Ping
    | CreateChallenge
    | CancelChallenge
    | AcceptChallenge,
    Field(discriminator="type"),
]
client_message = TypeAdapter(ClientMessage)


# ---- server -> client ----------------------------------------------------------------


class AuthOk(Message):
    type: Literal["auth_ok"] = "auth_ok"
    participant: ParticipantInfo
    activeGameId: str | None = None  # a Live Game this participant is already in, if any


class SeekQueued(Message):
    type: Literal["seek_queued"] = "seek_queued"
    timeControl: str
    rated: bool


class SeekCancelled(Message):
    type: Literal["seek_cancelled"] = "seek_cancelled"


class GameState(Message):
    """The whole game as of `serverTime`. Also the body of GET /games/{id}."""

    type: Literal["game_state"] = "game_state"
    gameId: str
    fen: str
    moves: list[MoveInfo]
    clock: ClockMs  # remaining time at serverTime; the side to move is still counting down
    serverTime: int
    status: Literal["live", "finished"]
    sideToMove: Literal["w", "b"]
    players: Players
    timeControl: str
    rated: bool
    result: str | None = None
    termination: str | None = None
    color: Literal["w", "b"] | None = None  # the receiver's color; None for REST / spectators


class GameStart(Message):
    type: Literal["game_start"] = "game_start"
    gameId: str
    color: Literal["w", "b"]
    game: GameState


class MovePlayed(Message):
    type: Literal["move"] = "move"
    gameId: str
    ply: int
    uci: str
    san: str
    fen: str
    clock: ClockMs
    serverTime: int


class MoveRejected(Message):
    type: Literal["move_rejected"] = "move_rejected"
    gameId: str
    reason: Literal["malformed", "illegal", "not_your_turn", "game_finished"]


class OpponentDisconnected(Message):
    type: Literal["opponent_disconnected"] = "opponent_disconnected"
    gameId: str
    abandonmentDeadline: int  # serverTime after which the opponent loses by abandonment


class OpponentReconnected(Message):
    type: Literal["opponent_reconnected"] = "opponent_reconnected"
    gameId: str


class SideRatingChange(BaseModel):
    before: float
    after: float
    provisional: bool  # of the new Rating


class RatingChanges(BaseModel):
    white: SideRatingChange
    black: SideRatingChange


class GameOver(Message):
    type: Literal["game_over"] = "game_over"
    gameId: str
    result: str
    termination: str
    ratingChanges: RatingChanges | None = None  # only for a rated game between two users (R1)


class ChallengeCreated(Message):
    type: Literal["challenge_created"] = "challenge_created"
    challengeId: str
    timeControl: str
    rated: bool


class ChallengeCancelled(Message):
    """Your Challenge closed without a game: "cancelled", "expired", "creator_left" (your last
    socket closed), "replaced" (you opened another) or "game_started" (you are playing elsewhere)."""

    type: Literal["challenge_cancelled"] = "challenge_cancelled"
    challengeId: str
    reason: str


class ErrorMessage(Message):
    type: Literal["error"] = "error"
    code: str
    message: str


class Pong(Message):
    type: Literal["pong"] = "pong"
    serverTime: int
