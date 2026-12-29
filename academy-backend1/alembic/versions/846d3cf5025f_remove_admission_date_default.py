"""remove admission date default

Revision ID: 846d3cf5025f
Revises: dd968d8c8ae8
Create Date: 2026-12-28 15:39:08.475339

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '846d3cf5025f'
down_revision: Union[str, Sequence[str], None] = 'dd968d8c8ae8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "students",
        sa.Column("admission_date", sa.Date(), nullable=False),
    )


def downgrade() -> None:
    """Restore the previous admission_date default."""
    op.alter_column(
        "students",
        "admission_date",
        existing_type=sa.DATE(),
        existing_nullable=False,
        server_default=sa.text("CURRENT_DATE"),
    )