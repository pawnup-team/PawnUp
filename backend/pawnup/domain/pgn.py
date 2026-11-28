import chess
import chess.pgn

from pawnup.domain.termination import Result, Termination
from pawnup.domain.time_control import TimeControl

# Same values as BRAND_PGN_EVENT / BRAND_PGN_SITE in src/constants.ts: the frontend recognises
# its own games by the Site header.
PGN_EVENT = "PawnUp Game"
PGN_SITE = "PawnUp"

_DRAW_TEXT = {
    Termination.STALEMATE: "Draw by stalemate",
    Termination.INSUFFICIENT_MATERIAL: "Draw by insufficient material",
    Termination.THREEFOLD_REPETITION: "Draw by threefold repetition",
    Termination.FIFTY_MOVE_RULE: "Draw by fifty-move rule",
    Termination.AGREEMENT: "Draw by agreement",
}
_WIN_TEXT = {
    Termination.CHECKMATE: "checkmate",
    Termination.RESIGNATION: "resignation",
    Termination.TIMEOUT: "time",  # "won on time"
    Termination.ABANDONMENT: "abandonment",
}


def describe_termination(result: Result, termination: Termination, white: str, black: str) -> str:
    """Human wording of how a game ended, as src/lib/termination.ts describeTermination.
    The winner is named by name, unless both players have the same name (two Guests): then by
    color, so "Guest won by resignation" cannot leave it unclear who won."""
    if result is Result.DRAW:
        return _DRAW_TEXT[termination]
    if white == black:
        white, black = "White", "Black"
    winner = white if result is Result.WHITE_WINS else black
    if termination is Termination.TIMEOUT:
        return f"{winner} won on time"
    return f"{winner} won by {_WIN_TEXT[termination]}"


def game_to_pgn(
    start_fen: str,
    moves_uci: list[str],
    white: str,
    black: str,
    time_control: str,
    result: Result | None,
    termination: Termination | None,
    utc_date: str | None = None,
    utc_time: str | None = None,
) -> str:
    """The PGN of a live (Result `*`) or finished game. `time_control` comes in as UL's
    `minutes+seconds` ("5+3") and is written in the PGN-standard `seconds+seconds` ("300+3").
    `utc_date` ("2026.11.28") and `utc_time` ("14:05:09") are when the Game started, in UTC, as
    Lichess writes them; the adapter formats them, so this module never touches the wall clock."""
    game = chess.pgn.Game()
    game.headers["Event"] = PGN_EVENT
    game.headers["Site"] = PGN_SITE
    if utc_date:
        game.headers["Date"] = utc_date
        game.headers["UTCDate"] = utc_date
    if utc_time:
        game.headers["UTCTime"] = utc_time
    game.headers["White"] = white
    game.headers["Black"] = black
    control = TimeControl.parse(time_control)
    game.headers["TimeControl"] = f"{control.base_seconds}+{control.increment_seconds}"
    game.headers["Result"] = result.value if result else "*"
    if result and termination:
        game.headers["Termination"] = describe_termination(result, termination, white, black)
    if start_fen != chess.STARTING_FEN:
        game.setup(chess.Board(start_fen))
    node = game
    for uci in moves_uci:
        node = node.add_variation(chess.Move.from_uci(uci))
    return str(game)
