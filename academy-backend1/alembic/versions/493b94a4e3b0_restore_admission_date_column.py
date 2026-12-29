
"""restore admission date column

Revision ID: 493b94a4e3b0
Revises: 4c0fb99108de
Create Date: 2026-12-28 15:45:13.013666

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Revision identifiers used by Alembic.
revision: str = '493b94a4e3b0'
down_revision: Union[str, Sequence[str], None] = '4c0fb99108de'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Restore admission_date as a mandatory column without a default."""
    op.add_column(
        "students",
        sa.Column(
            "admission_date",
            sa.Date(),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Remove admission_date when downgrading."""
    op.drop_column("students", "admission_date")
