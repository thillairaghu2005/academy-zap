"""question domain, explanation and judge problem link

Revision ID: e2a1c0000005
Revises: e2a1c0000004
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e2a1c0000005"
down_revision = "e2a1c0000004"
branch_labels = None
# The `question` table comes from the assessments branch.
depends_on = "a1b2c3d4e5f6"


def upgrade() -> None:
    op.add_column(
        "question", sa.Column("domain", sa.String(80), nullable=False, server_default="")
    )
    op.add_column(
        "question", sa.Column("explanation", sa.Text(), nullable=False, server_default="")
    )
    op.add_column("question", sa.Column("problem_id", postgresql.UUID(as_uuid=True)))


def downgrade() -> None:
    op.drop_column("question", "problem_id")
    op.drop_column("question", "explanation")
    op.drop_column("question", "domain")
