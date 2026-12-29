"""account: token purpose, onboarding answers and preferences

Revision ID: e2a1c0000001
Revises: a3b4c5d6e7f8
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e2a1c0000001"
down_revision = "a3b4c5d6e7f8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "password_set_token",
        sa.Column("purpose", sa.String(8), nullable=False, server_default="set"),
    )
    op.create_table(
        "account_profile",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("onboarding", postgresql.JSONB(), nullable=True),
        sa.Column("preferences", postgresql.JSONB(), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("account_profile")
    op.execute("DELETE FROM password_set_token WHERE purpose <> 'set'")
    op.drop_column("password_set_token", "purpose")
