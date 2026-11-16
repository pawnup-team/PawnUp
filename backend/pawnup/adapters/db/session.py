from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from pawnup.config import get_settings, normalise_db_url


def make_engine(url: str | None = None) -> Engine:
    """Small pool; pre-ping because Neon suspends idle connections and Render restarts."""
    return create_engine(
        normalise_db_url(url or get_settings().database_url),
        pool_size=5,
        max_overflow=2,
        pool_pre_ping=True,
        pool_recycle=300,
    )


def make_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(engine, expire_on_commit=False)
