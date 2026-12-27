
"""add course admission fee

Revision ID: b0a9c306d6f4
Revises: 6d3539a20ed2
Create Date: 2026-12-10 13:50:01.358201
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b0a9c306d6f4'
down_revision: Union[str, Sequence[str], None] = '6d3539a20ed2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'courses',
        sa.Column(
            'admission_fee',
            sa.Numeric(precision=12, scale=2),
            server_default=sa.text('0'),
            nullable=False,
        ),
    )

    op.create_check_constraint(
        'ck_courses_admission_fee_nonneg',
        'courses',
        'admission_fee >= 0',
    )


def downgrade() -> None:
    op.drop_constraint(
        'ck_courses_admission_fee_nonneg',
        'courses',
        type_='check',
    )

    op.drop_column('courses', 'admission_fee')
