import os

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError

from pawnup.adapters.db.models import Base
from pawnup.adapters.db.session import make_engine, make_session_factory
from pawnup.config import get_settings, normalise_db_url


@pytest.fixture(scope="session")
def db_engine():
    """The separate test database: created if missing, migrated with alembic once per run."""
    url = make_url(normalise_db_url(get_settings().test_database_url))
    try:
        admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
        with admin.connect() as conn:
            exists = conn.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :n"), {"n": url.database}
            )
            if not exists:
                conn.execute(text(f'CREATE DATABASE "{url.database}"'))
        admin.dispose()
    except OperationalError as error:
        if os.environ.get("CI"):
            raise
        pytest.skip(f"no local Postgres (docker compose up -d db): {error.orig}")
    os.environ["ALEMBIC_DATABASE_URL"] = url.render_as_string(hide_password=False)
    command.upgrade(Config("alembic.ini"), "head")
    engine = make_engine(url.render_as_string(hide_password=False))
    yield engine
    engine.dispose()


@pytest.fixture
def sessions(db_engine):
    yield make_session_factory(db_engine)
    with db_engine.begin() as conn:  # leave the database empty for the next test
        names = ", ".join(t.name for t in reversed(Base.metadata.sorted_tables))
        conn.execute(text(f"TRUNCATE {names} CASCADE"))
