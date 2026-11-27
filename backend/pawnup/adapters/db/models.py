import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    Uuid,
    func,
    literal_column,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# Glicko-2 defaults, so the rating session needs no new migration.
DEFAULT_RATING = 1500.0
DEFAULT_RATING_DEVIATION = 350.0
DEFAULT_VOLATILITY = 0.06


class Base(DeclarativeBase):
    pass


class UserRow(Base):
    __tablename__ = "users"
    # Usernames are unique ignoring case ("Ana" and "ana" are the same person).
    __table_args__ = (
        Index("uq_users_username_lower", func.lower(literal_column("username")), unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(32), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class GameRow(Base):
    __tablename__ = "games"
    __table_args__ = (
        CheckConstraint(
            "(white_user_id IS NULL) <> (white_guest_id IS NULL)",
            name="ck_games_white_one_participant",
        ),
        CheckConstraint(
            "(black_user_id IS NULL) <> (black_guest_id IS NULL)",
            name="ck_games_black_one_participant",
        ),
        CheckConstraint("status IN ('live', 'finished')", name="ck_games_status"),
        # Rule R4 in the schema: a finished game has a Result and a Termination, a live one has neither.
        CheckConstraint(
            "(status = 'finished') = (result IS NOT NULL AND termination IS NOT NULL)",
            name="ck_games_result_and_termination_together",
        ),
        # Rule R1 in the schema: guests never play rated games.
        CheckConstraint(
            "NOT rated OR (white_user_id IS NOT NULL AND black_user_id IS NOT NULL)",
            name="ck_games_rated_needs_two_users",
        ),
        Index("ix_games_status", "status"),
        Index("ix_games_white_user", "white_user_id"),
        Index("ix_games_black_user", "black_user_id"),
        # The rating change of a rated game is recorded all together or not at all: its presence
        # is the "ratings applied" marker that makes applying them idempotent (see
        # SqlRatingRepository.apply_game).
        CheckConstraint(
            "(white_rating_before IS NULL) = (white_rating_after IS NULL) "
            "AND (white_rating_after IS NULL) = (black_rating_before IS NULL) "
            "AND (black_rating_before IS NULL) = (black_rating_after IS NULL)",
            name="ck_games_rating_change_all_or_none",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    white_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    white_guest_id: Mapped[str | None] = mapped_column(String(64))
    black_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    black_guest_id: Mapped[str | None] = mapped_column(String(64))
    time_control: Mapped[str] = mapped_column(String(16), nullable=False)  # e.g. "5+3"
    rated: Mapped[bool] = mapped_column(Boolean, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="live")
    result: Mapped[str | None] = mapped_column(String(8))  # "1-0", "0-1", "1/2-1/2"
    termination: Mapped[str | None] = mapped_column(String(32))
    start_fen: Mapped[str] = mapped_column(String(100), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    white_rating_before: Mapped[float | None] = mapped_column(Float)
    white_rating_after: Mapped[float | None] = mapped_column(Float)
    black_rating_before: Mapped[float | None] = mapped_column(Float)
    black_rating_after: Mapped[float | None] = mapped_column(Float)


class MoveRow(Base):
    __tablename__ = "moves"
    __table_args__ = (UniqueConstraint("game_id", "ply", name="uq_moves_game_ply"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    game_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), nullable=False
    )
    ply: Mapped[int] = mapped_column(Integer, nullable=False)  # 1 = White's first move
    uci: Mapped[str] = mapped_column(String(8), nullable=False)
    san: Mapped[str] = mapped_column(String(16), nullable=False)
    white_clock_ms: Mapped[int] = mapped_column(BigInteger, nullable=False)
    black_clock_ms: Mapped[int] = mapped_column(BigInteger, nullable=False)
    played_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class RatingRow(Base):
    __tablename__ = "ratings"
    __table_args__ = (Index("ix_ratings_category_rating", "category", "rating"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    category: Mapped[str] = mapped_column(String(16), primary_key=True)  # Rating Category
    rating: Mapped[float] = mapped_column(Float, nullable=False, default=DEFAULT_RATING)
    rating_deviation: Mapped[float] = mapped_column(
        Float, nullable=False, default=DEFAULT_RATING_DEVIATION
    )
    volatility: Mapped[float] = mapped_column(Float, nullable=False, default=DEFAULT_VOLATILITY)
    games_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
