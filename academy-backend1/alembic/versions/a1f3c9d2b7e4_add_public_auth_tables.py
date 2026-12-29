"""add public authentication tables

Revision ID: a1f3c9d2b7e4
Revises: cac22565f656
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a1f3c9d2b7e4"
down_revision: Union[str, Sequence[str], None] = "cac22565f656"
branch_labels = None
depends_on = None


def _id():
    return sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True)


def _ts(name, nullable=False, default=False):
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable,
                     server_default=sa.func.now() if default else None)


def _owner():
    return sa.Column("public_user_id", postgresql.UUID(as_uuid=True),
                     sa.ForeignKey("public_users.id", ondelete="CASCADE"), nullable=False)


def _count(name, start):
    return sa.Column(name, sa.Integer(), nullable=False, server_default=sa.text(start))


def upgrade() -> None:
    op.create_table(
        "public_users", _id(),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255)),
        _ts("email_verified_at"),
        _count("failed_login_count", "0"),
        _ts("locked_until", nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        _ts("last_login_at", nullable=True),
        _ts("created_at", default=True),
    )
    op.create_index("ix_public_users_email", "public_users", ["email"], unique=True)
    op.create_table(
        "public_refresh_tokens", _id(), _owner(),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        _ts("expires_at"), _ts("revoked_at", nullable=True), _ts("created_at", default=True),
    )
    op.create_index("ix_public_refresh_tokens_public_user_id", "public_refresh_tokens", ["public_user_id"])
    op.create_table(
        "social_identities", _id(), _owner(),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("provider_user_id", sa.String(255), nullable=False),
        _ts("created_at", default=True),
        sa.UniqueConstraint("provider", "provider_user_id", name="uq_social_provider_user"),
        sa.UniqueConstraint("public_user_id", "provider", name="uq_social_one_per_provider"),
    )
    op.create_table(
        "email_verifications", _id(),
        sa.Column("purpose", sa.String(20), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(120)),
        sa.Column("password_hash", sa.String(255)),
        sa.Column("provider", sa.String(20)),
        sa.Column("provider_user_id", sa.String(255)),
        sa.Column("code_hash", sa.String(64)),
        _count("attempts", "0"), _count("send_count", "1"),
        _ts("expires_at"), _ts("last_sent_at"), _ts("consumed_at", nullable=True), _ts("created_at", default=True),
    )
    op.create_index("ix_email_verifications_email", "email_verifications", ["email", "last_sent_at"])


def downgrade() -> None:
    for table in ("email_verifications", "social_identities", "public_refresh_tokens", "public_users"):
        op.drop_table(table)
