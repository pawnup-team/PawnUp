import chess


def can_still_mate(board: chess.Board, color: chess.Color) -> bool:
    """The one definition of Insufficient Material, per side: True if `color` could still
    checkmate (with the opponent's help). Rule R5 and the frontend both depend on it."""
    return not board.has_insufficient_material(color)
