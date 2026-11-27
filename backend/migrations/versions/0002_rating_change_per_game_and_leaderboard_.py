"""rating change per game and leaderboard indexes

Revision ID: 0002
Revises: 0001

Safe to run on production data (Render applies it on every start):
  - the four new columns are NULLable with no default, so Postgres adds them without rewriting
    the table and every existing row stays valid;
  - the CHECK constraint holds for existing rows (all four columns are NULL);
  - the indexes are only read by new queries;
  - a game with NULL rating columns that is rated and finished is simply "ratings not applied
    yet", which the server applies at its next start (see RatingService.apply_pending).
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("games", sa.Column("white_rating_before", sa.Float(), nullable=True))
    op.add_column("games", sa.Column("white_rating_after", sa.Float(), nullable=True))
    op.add_column("games", sa.Column("black_rating_before", sa.Float(), nullable=True))
    op.add_column("games", sa.Column("black_rating_after", sa.Float(), nullable=True))
    op.create_check_constraint(
        "ck_games_rating_change_all_or_none",
        "games",
        "(white_rating_before IS NULL) = (white_rating_after IS NULL) "
        "AND (white_rating_after IS NULL) = (black_rating_before IS NULL) "
        "AND (black_rating_before IS NULL) = (black_rating_after IS NULL)",
    )
    op.create_index("ix_games_black_user", "games", ["black_user_id"], unique=False)
    op.create_index("ix_games_white_user", "games", ["white_user_id"], unique=False)
    op.create_index("ix_ratings_category_rating", "ratings", ["category", "rating"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_ratings_category_rating", table_name="ratings")
    op.drop_index("ix_games_white_user", table_name="games")
    op.drop_index("ix_games_black_user", table_name="games")
    op.drop_constraint("ck_games_rating_change_all_or_none", "games", type_="check")
    op.drop_column("games", "black_rating_after")
    op.drop_column("games", "black_rating_before")
    op.drop_column("games", "white_rating_after")
    op.drop_column("games", "white_rating_before")
