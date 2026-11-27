import pytest

from pawnup.domain.glicko2 import (
    DEFAULT_RATING,
    MAX_DEVIATION,
    MIN_DEVIATION,
    PROVISIONAL_ABOVE,
    Glicko2Rating,
    update,
)

NEWCOMER = Glicko2Rating()


def test_the_worked_example_from_glickmans_paper():
    """Section 'Example calculation' of the Glicko-2 paper: 1500 / 200 / 0.06 beats a 1400 player,
    loses to a 1550 player and to a 1700 player, with tau = 0.5."""
    player = Glicko2Rating(1500, 200, 0.06)
    results = [
        (Glicko2Rating(1400, 30, 0.06), 1.0),
        (Glicko2Rating(1550, 100, 0.06), 0.0),
        (Glicko2Rating(1700, 300, 0.06), 0.0),
    ]
    new = update(player, results, tau=0.5)
    assert new.rating == pytest.approx(1464.06, abs=0.01)
    assert new.deviation == pytest.approx(151.52, abs=0.01)
    assert new.volatility == pytest.approx(0.05999, abs=0.00001)


def test_a_win_raises_the_rating_and_a_loss_lowers_it():
    after_win = update(NEWCOMER, [(NEWCOMER, 1.0)])
    after_loss = update(NEWCOMER, [(NEWCOMER, 0.0)])
    assert after_win.rating > DEFAULT_RATING > after_loss.rating


def test_two_equals_gain_and_lose_the_same_amount():
    win = update(NEWCOMER, [(NEWCOMER, 1.0)])
    loss = update(NEWCOMER, [(NEWCOMER, 0.0)])
    assert win.rating - DEFAULT_RATING == pytest.approx(DEFAULT_RATING - loss.rating)


def test_a_draw_between_equals_barely_moves_the_rating():
    drawn = update(NEWCOMER, [(NEWCOMER, 0.5)])
    assert abs(drawn.rating - DEFAULT_RATING) < 0.01


def test_a_draw_against_a_stronger_player_gains_and_against_a_weaker_loses():
    strong, weak = Glicko2Rating(1800, 80, 0.06), Glicko2Rating(1200, 80, 0.06)
    assert update(NEWCOMER, [(strong, 0.5)]).rating > DEFAULT_RATING
    assert update(NEWCOMER, [(weak, 0.5)]).rating < DEFAULT_RATING


def test_the_deviation_shrinks_after_a_game():
    assert update(NEWCOMER, [(NEWCOMER, 1.0)]).deviation < NEWCOMER.deviation
    settled = Glicko2Rating(1500, 60, 0.06)
    assert update(Glicko2Rating(1500, 200, 0.06), [(settled, 0.5)]).deviation < 200


def test_the_deviation_never_leaves_its_limits():
    certain = Glicko2Rating(1500, 1.0, 0.06)  # a made-up, impossibly sure rating
    assert update(certain, [(certain, 0.5)]).deviation == MIN_DEVIATION
    assert update(Glicko2Rating(1500, 5000, 0.06), [(NEWCOMER, 1.0)]).deviation == MAX_DEVIATION


def test_beating_a_much_stronger_player_gains_more_than_beating_an_equal():
    equal = update(NEWCOMER, [(NEWCOMER, 1.0)]).rating
    strong = update(NEWCOMER, [(Glicko2Rating(1900, 60, 0.06), 1.0)]).rating
    assert strong > equal


def test_an_unsure_player_moves_more_than_a_settled_one():
    settled = Glicko2Rating(1500, 60, 0.06)
    assert update(NEWCOMER, [(NEWCOMER, 1.0)]).rating > update(settled, [(NEWCOMER, 1.0)]).rating


def test_without_games_only_the_deviation_grows():
    idle = update(Glicko2Rating(1600, 100, 0.06), [])
    assert idle.rating == 1600 and idle.deviation > 100
    assert update(Glicko2Rating(1600, MAX_DEVIATION, 0.06), []).deviation == MAX_DEVIATION


def test_a_rating_is_provisional_while_its_deviation_is_high():
    assert NEWCOMER.provisional
    assert not Glicko2Rating(1500, PROVISIONAL_ABOVE, 0.06).provisional
    assert Glicko2Rating(1500, PROVISIONAL_ABOVE + 0.1, 0.06).provisional


def test_a_new_player_becomes_settled_after_a_dozen_games():
    rating = NEWCOMER
    for _ in range(12):
        rating = update(rating, [(Glicko2Rating(1500, 60, 0.06), 0.5)])
    assert not rating.provisional
