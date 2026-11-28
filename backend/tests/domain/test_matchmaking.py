import pytest

from pawnup.domain.matchmaking import FixedRatingWindow, Seek, WideningRatingWindow, pair
from pawnup.domain.time_control import TimeControl

BLITZ = TimeControl.parse("5+3")
BULLET = TimeControl.parse("1+0")


def seek(user, rating, time_control=BLITZ, rated=True, created=0):
    return Seek(user, time_control, rated, rating, created)


def test_same_time_control_and_close_ratings_are_paired():
    pairings = pair([seek("a", 1500), seek("b", 1600)], 0)
    assert [(p.first.user_id, p.second.user_id) for p in pairings] == [("a", "b")]


def test_different_time_control_is_never_paired():
    assert pair([seek("a", 1500), seek("b", 1500, BULLET)], 0) == []


def test_ratings_outside_the_window_are_not_paired():
    assert pair([seek("a", 1500), seek("b", 1701)], 0) == []
    assert len(pair([seek("a", 1500), seek("b", 1700)], 0)) == 1  # boundary is inclusive


def test_window_is_replaceable():
    assert len(pair([seek("a", 1000), seek("b", 1900)], 0, FixedRatingWindow(1000))) == 1


def test_rated_and_casual_seeks_do_not_mix():
    assert pair([seek("a", 1500, rated=True), seek("b", 1500, rated=False)], 0) == []


def test_guest_cannot_seek_rated():
    with pytest.raises(ValueError):
        seek("guest", None, rated=True)


def test_guest_pairs_in_casual_only():
    guest = seek("g", None, rated=False)
    assert len(pair([guest, seek("u", 1800, rated=False)], 0)) == 1
    assert pair([guest, seek("u", 1800, rated=True)], 0) == []


def test_same_user_is_not_paired_with_themselves():
    assert pair([seek("a", 1500), seek("a", 1500)], 0) == []


def test_longest_waiting_is_served_first_with_closest_rating():
    seeks = [seek("a", 1500, created=0), seek("b", 1650, created=1), seek("c", 1520, created=2)]
    pairings = pair(seeks, 0)
    assert [(p.first.user_id, p.second.user_id) for p in pairings] == [("a", "c")]


WIDENING = WideningRatingWindow(start=100, growth_per_second=10, cap=400)  # explicit, not default


def test_widening_window_pairs_only_after_waiting_long_enough():
    seeks = [seek("a", 1500, created=0), seek("b", 1650, created=0)]
    assert pair(seeks, 0, WIDENING) == []
    assert pair(seeks, 4_000, WIDENING) == []  # width 140 < 150
    assert len(pair(seeks, 5_000, WIDENING)) == 1  # width 150


def test_widening_window_never_exceeds_its_cap():
    seeks = [seek("a", 1500), seek("b", 1901)]
    assert pair(seeks, 10_000_000, WIDENING) == []
    assert len(pair([seek("a", 1500), seek("b", 1900)], 10_000_000, WIDENING)) == 1


def test_the_default_window_pairs_a_900_point_gap_only_after_waiting_80_seconds():  # R3
    seeks = [seek("a", 1100, created=0), seek("b", 2000, created=0)]
    default = WideningRatingWindow()
    assert pair(seeks, 0, default) == []
    assert pair(seeks, 79_000, default) == []  # width 890 < 900
    assert len(pair(seeks, 80_000, default)) == 1  # width 900


def test_the_default_window_stops_at_1000():  # R3
    assert pair([seek("a", 1000), seek("b", 2001)], 10_000_000, WideningRatingWindow()) == []
    assert len(pair([seek("a", 1000), seek("b", 2000)], 10_000_000, WideningRatingWindow())) == 1


def test_widening_window_never_overrides_the_time_control():
    seeks = [seek("a", 1500), seek("b", 1500, BULLET)]
    assert pair(seeks, 10_000_000, WIDENING) == []
