import os

from alembic import context

from pawnup.adapters.db.models import Base
from pawnup.adapters.db.session import make_engine

# Tests point alembic at the test database through this variable.
engine = make_engine(os.environ.get("ALEMBIC_DATABASE_URL"))

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
