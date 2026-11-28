import pytest

from pawnup.domain.time_control import LOBBY_TIME_CONTROLS, TimeControl
from pawnup.services.game_service import GameService, Seat
from pawnup.services.matchmaking_service import Matchmaking, SeekRejected
from tests.fakes import (
    FakeGameRepository,
    FakeRatingRepository,
    FakeTimeSource,
    FakeUserRepository,
)


class FixedRandom:
    def __init__(self, value=0.1):
        self.value = value

    def random(self):
        return self.value


class Lobby:
    def __init__(self, roll=0.1):
        self.time = FakeTimeSource(1_000_000)
        self.games = FakeGameRepository()
        self.users = FakeUserRepository()
        self.ratings = FakeRatingRepository()
        self.rng = FixedRandom(roll)
        service = GameService(self.games, self.users, self.time)
        self.service = service
        self.matchmaking = Matchmaking(service, self.ratings, self.time, self.rng)

    def user(self, name, rating=None, category="blitz"):
        record = self.users.add(name, "hash")
        if rating is not None:
            self.ratings.set(record.id, category, rating)
        return Seat(str(record.id), False, name)

    def seek(self, seat, time_control="5+3", rated=False):
        return self.matchmaking.seek(seat, time_control, rated)


GUEST_A, GUEST_B = Seat("guest-a", True), Seat("guest-b", True)


def test_two_seeks_with_the_same_time_control_are_paired_into_a_game():
    lobby = Lobby()
    assert lobby.seek(GUEST_A) == []
    [match] = lobby.seek(GUEST_B)
    assert match.time_control == "5+3" and not match.rated
    assert lobby.games.get(match.game_id).time_control == "5+3"
    assert lobby.service.active_game_id("guest-a") == match.game_id
    assert not lobby.matchmaking.is_seeking("guest-a") and not lobby.matchmaking.is_seeking(
        "guest-b"
    )


def test_different_time_controls_never_pair_however_long_they_wait():  # R3
    lobby = Lobby()
    lobby.seek(GUEST_A, "5+3")
    lobby.seek(GUEST_B, "3+0")
    lobby.time.advance(10_000_000)
    assert lobby.matchmaking.tick() == []


def test_a_seek_outside_the_window_pairs_only_after_waiting():  # R3
    lobby = Lobby()
    lobby.seek(lobby.user("ana", 1500), rated=True)
    assert lobby.seek(lobby.user("bob", 1800), rated=True) == []  # 300 apart, window starts at 100
    lobby.time.advance(19_000)
    assert lobby.matchmaking.tick() == []  # window is 290 wide
    lobby.time.advance(1_000)
    [match] = lobby.matchmaking.tick()  # 300 wide
    assert match.rated


def test_the_window_stops_widening_at_its_cap():  # R3
    lobby = Lobby()
    lobby.seek(lobby.user("ana", 1000), rated=True)
    lobby.seek(lobby.user("bob", 2100), rated=True)
    lobby.time.advance(10_000_000)
    assert lobby.matchmaking.tick() == []  # 1100 apart, the cap is 1000


def test_a_guest_cannot_seek_a_rated_game():  # R1
    lobby = Lobby()
    with pytest.raises(SeekRejected) as error:
        lobby.seek(GUEST_A, rated=True)
    assert error.value.code == "guests_cannot_play_rated"
    assert not lobby.matchmaking.is_seeking("guest-a")


def test_rated_and_casual_seeks_never_pair():
    lobby = Lobby()
    lobby.seek(lobby.user("ana", 1500), rated=True)
    assert lobby.seek(lobby.user("bob", 1500), rated=False) == []


def test_a_guest_pairs_with_a_user_in_a_casual_game():
    lobby = Lobby()
    lobby.seek(GUEST_A)
    [match] = lobby.seek(lobby.user("ana", 1500))
    assert not match.rated
    assert {match.white.is_guest, match.black.is_guest} == {True, False}


def test_a_rated_game_is_stored_as_rated_only_when_both_seeks_were():
    lobby = Lobby()
    lobby.seek(lobby.user("ana"), rated=True)
    [match] = lobby.seek(lobby.user("bob"), rated=True)
    assert lobby.games.get(match.game_id).rated


def test_a_user_without_a_rating_row_counts_as_1500_and_the_right_category_is_read():
    lobby = Lobby()
    lobby.seek(lobby.user("ana", 1900, category="rapid"), rated=True)  # a rapid rating, not blitz
    [match] = lobby.seek(lobby.user("bob"), rated=True)  # blitz: both 1500 and 1500
    assert match.rated


def test_time_controls_off_the_lobby_list_are_rejected():
    lobby = Lobby()
    for bad in ["7+3", "5", "abc", "0+0", "5+3 "]:
        with pytest.raises(SeekRejected) as error:
            lobby.seek(GUEST_A, bad)
        assert error.value.code == "bad_time_control"


def test_every_lobby_time_control_is_in_canonical_form():
    assert all(str(TimeControl.parse(text)) == text for text in LOBBY_TIME_CONTROLS)


def test_someone_already_in_a_live_game_cannot_seek_again():
    lobby = Lobby()
    lobby.seek(GUEST_A)
    lobby.seek(GUEST_B)
    with pytest.raises(SeekRejected) as error:
        lobby.seek(GUEST_A, "3+0")
    assert error.value.code == "already_in_game"


def test_a_new_seek_replaces_the_old_one_and_cancel_removes_it():
    lobby = Lobby()
    lobby.seek(GUEST_A, "5+3")
    lobby.seek(GUEST_A, "3+0")
    assert lobby.seek(GUEST_B, "5+3") == []  # A no longer wants 5+3
    assert lobby.matchmaking.cancel("guest-a") is True
    assert lobby.matchmaking.cancel("guest-a") is False
    assert lobby.seek(Seat("guest-c", True), "3+0") == []


@pytest.mark.parametrize(("roll", "white"), [(0.1, "guest-a"), (0.9, "guest-b")])
def test_colors_come_from_the_injected_randomness(roll, white):
    lobby = Lobby(roll)
    lobby.seek(GUEST_A)
    [match] = lobby.seek(GUEST_B)
    assert match.white.participant_id == white


def test_a_participant_is_never_paired_with_themselves():  # R3
    lobby = Lobby()
    ana = lobby.user("ana", 1500)
    lobby.seek(ana)
    assert lobby.seek(ana) == []  # the second Seek replaces the first: still one Seek
    lobby.time.advance(10_000_000)
    assert lobby.matchmaking.tick() == []
    assert lobby.service.live_game_ids() == []
