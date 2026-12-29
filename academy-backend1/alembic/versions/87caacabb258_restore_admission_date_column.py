"""restore admission date column

Revision ID: 87caacabb258
Revises: 846d3cf5025f
Create Date: 2026-12-28 15:43:43.162523

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '87caacabb258'
down_revision: Union[str, Sequence[str], None] = '846d3cf5025f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
