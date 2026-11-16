import time


class SystemTimeSource:
    """The real wall clock, as epoch milliseconds (so `serverTime` in messages matches)."""

    def now_ms(self) -> int:
        return time.time_ns() // 1_000_000
