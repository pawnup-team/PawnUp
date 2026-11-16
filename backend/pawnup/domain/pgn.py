import chess
import chess.pgn

from pawnup.domain.termination import Result, Termination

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
    """Human wording of how a game ended, as src/lib/termination.ts describeTermination."""
    if result is Result.DRAW:
        return _DRAW_TEXT[termination]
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
) -> str:
    """The PGN of a live (Result `*`) or finished game. TimeControl is written as
    `minutes+seconds`, the canonical form in UL (not the seconds form of the PGN standard)."""
    game = chess.pgn.Game()
    game.headers["Event"] = PGN_EVENT
    game.headers["Site"] = PGN_SITE
    game.headers["White"] = white
    game.headers["Black"] = black
    game.headers["TimeControl"] = time_control
    game.headers["Result"] = result.value if result else "*"
    if result and termination:
        game.headers["Termination"] = describe_termination(result, termination, white, black)
    if start_fen != chess.STARTING_FEN:
        game.setup(chess.Board(start_fen))
    node = game
    for uci in moves_uci:
        node = node.add_variation(chess.Move.from_uci(uci))
    return str(game)
