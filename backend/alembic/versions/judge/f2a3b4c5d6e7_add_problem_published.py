"""Problems can be drafts; learners only see published ones.

Revision ID: f2a3b4c5d6e7
Revises: d1e2f3a4b5c6
Create Date: 2026-12-27
"""

import sqlalchemy as sa

from alembic import op

revision = "f2a3b4c5d6e7"
down_revision = "d1e2f3a4b5c6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "problem", sa.Column("published", sa.Boolean(), nullable=False, server_default=sa.false())
    )
    # Problems that exist already are visible today; keep them that way.
    op.execute("UPDATE problem SET published = true")


def downgrade() -> None:
    op.drop_column("problem", "published")
