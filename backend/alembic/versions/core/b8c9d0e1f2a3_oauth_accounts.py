"""Google/GitHub identities, optional password, verified flag, token version

Revision ID: b8c9d0e1f2a3
Revises: a7b8c9d0e1f2
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "b8c9d0e1f2a3"
down_revision: str | Sequence[str] | None = "a7b8c9d0e1f2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column("user", "hashed_password", existing_type=sa.String(255), nullable=True)
    op.add_column(
        "user",
        sa.Column("email_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "user", sa.Column("token_version", sa.Integer(), nullable=False, server_default="0")
    )
    op.create_table(
        "oauth_account",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("provider_user_id", sa.String(255), nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("user.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.UniqueConstraint("provider", "provider_user_id"),
    )
    op.create_index("ix_oauth_account_user_id", "oauth_account", ["user_id"])


def downgrade() -> None:
    op.drop_table("oauth_account")
    op.drop_column("user", "token_version")
    op.drop_column("user", "email_verified")
    op.alter_column("user", "hashed_password", existing_type=sa.String(255), nullable=False)
