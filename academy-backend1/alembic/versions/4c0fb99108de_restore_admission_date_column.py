"""restore admission date column

Revision ID: 4c0fb99108de
Revises: 87caacabb258
Create Date: 2026-12-28 15:44:01.836056

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4c0fb99108de'
down_revision: Union[str, Sequence[str], None] = '87caacabb258'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
