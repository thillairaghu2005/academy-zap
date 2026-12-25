"""entitlement expiry; free labs and problems

Revision ID: c9d0e1f2a3b4
Revises: b8c9d0e1f2a3
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c9d0e1f2a3b4"
down_revision: str | Sequence[str] | None = "b8c9d0e1f2a3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("entitlement", sa.Column("expires_at", sa.DateTime(timezone=True)))
    for table in ("lab", "problem"):
        op.add_column(
            table, sa.Column("is_free", sa.Boolean(), nullable=False, server_default=sa.false())
        )


def downgrade() -> None:
    for table in ("lab", "problem"):
        op.drop_column(table, "is_free")
    op.drop_column("entitlement", "expires_at")
