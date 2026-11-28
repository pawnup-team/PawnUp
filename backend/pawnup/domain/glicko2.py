"""Glicko-2 (Glickman, 2013, http://www.glicko.net/glicko/glicko2.pdf) as pure functions.

A Rating is three numbers: the rating itself, its Rating Deviation (how unsure we are) and its
Volatility (how erratic the results are). PawnUp updates after EVERY game, i.e. a rating period
of one game, as Lichess does.
"""

import math
from dataclasses import dataclass

# The three starting values for a player who has never played (Glicko-2 defaults).
DEFAULT_RATING = 1500.0
DEFAULT_DEVIATION = 350.0
DEFAULT_VOLATILITY = 0.06

# Proposed parameters (flagged in the Session 6 report):
TAU = 0.5  # system constant: how fast Volatility may change (paper: 0.3 to 1.2)
MIN_DEVIATION = 45.0  # a rating never becomes certain: it always keeps moving
MAX_DEVIATION = 350.0  # a rating is never less certain than a newcomer's
EPSILON = 1e-6  # convergence tolerance of the Volatility search
PROVISIONAL_ABOVE = 110.0  # Rating Deviation over this is shown with a "?"

_SCALE = 173.7178  # converts between the Glicko scale (1500, 350) and the Glicko-2 scale (0, 2)


@dataclass(frozen=True)
class Glicko2Rating:
    rating: float = DEFAULT_RATING
    deviation: float = DEFAULT_DEVIATION
    volatility: float = DEFAULT_VOLATILITY

    @property
    def provisional(self) -> bool:
        return self.deviation > PROVISIONAL_ABOVE


def _g(phi: float) -> float:
    return 1.0 / math.sqrt(1.0 + 3.0 * phi * phi / (math.pi * math.pi))


def _expected(mu: float, mu_j: float, phi_j: float) -> float:
    return 1.0 / (1.0 + math.exp(-_g(phi_j) * (mu - mu_j)))


def _new_volatility(phi: float, v: float, delta: float, sigma: float, tau: float) -> float:
    """Step 5 of the paper: the new Volatility, found with the Illinois algorithm."""
    a = math.log(sigma * sigma)

    def f(x: float) -> float:
        ex = math.exp(x)
        return ex * (delta * delta - phi * phi - v - ex) / (2 * (phi * phi + v + ex) ** 2) - (
            x - a
        ) / (tau * tau)

    low = a
    if delta * delta > phi * phi + v:
        high = math.log(delta * delta - phi * phi - v)
    else:
        k = 1
        while f(a - k * tau) < 0:
            k += 1
        high = a - k * tau
    f_low, f_high = f(low), f(high)
    while abs(high - low) > EPSILON:
        mid = low + (low - high) * f_low / (f_high - f_low)
        f_mid = f(mid)
        if f_mid * f_high <= 0:
            low, f_low = high, f_high
        else:
            f_low /= 2
        high, f_high = mid, f_mid
    return math.exp(low / 2)


def update(
    player: Glicko2Rating,
    results: list[tuple[Glicko2Rating, float]],
    tau: float = TAU,
) -> Glicko2Rating:
    """The player's new Rating after a rating period.

    `results` are (opponent's Rating, the player's game score against them), the game score being
    Glicko-2's number for a Result from the player's side: 1 for a win, 0.5 a draw, 0 a loss.
    With no results only the Rating Deviation grows. PawnUp passes exactly one result.
    """
    mu = (player.rating - DEFAULT_RATING) / _SCALE
    phi = player.deviation / _SCALE
    if not results:
        phi_up = math.sqrt(phi * phi + player.volatility * player.volatility)
        return Glicko2Rating(player.rating, _clamp(phi_up * _SCALE), player.volatility)

    opponents = [
        ((o.rating - DEFAULT_RATING) / _SCALE, o.deviation / _SCALE, score) for o, score in results
    ]
    v = 1.0 / sum(
        _g(phi_j) ** 2 * _expected(mu, mu_j, phi_j) * (1 - _expected(mu, mu_j, phi_j))
        for mu_j, phi_j, _ in opponents
    )
    gain = sum(_g(phi_j) * (s - _expected(mu, mu_j, phi_j)) for mu_j, phi_j, s in opponents)
    sigma = _new_volatility(phi, v, v * gain, player.volatility, tau)
    phi_star = math.sqrt(phi * phi + sigma * sigma)
    phi_new = 1.0 / math.sqrt(1.0 / (phi_star * phi_star) + 1.0 / v)
    mu_new = mu + phi_new * phi_new * gain
    return Glicko2Rating(
        rating=_SCALE * mu_new + DEFAULT_RATING,
        deviation=_clamp(_SCALE * phi_new),
        volatility=sigma,
    )


def _clamp(deviation: float) -> float:
    return min(max(deviation, MIN_DEVIATION), MAX_DEVIATION)
