"""create attendance table

Revision ID: d166e55c28e3
Revises: f8a6ace3c308
"""

from typing import Sequence, Union

from alembic import op

revision: str = "d166e55c28e3"
down_revision: Union[str, Sequence[str], None] = "f8a6ace3c308"
branch_labels = None
depends_on = None


# Keeps the deleted revision in the migration history.
def upgrade() -> None:
    pass


# Reverses this empty migration.
def downgrade() -> None:
    pass