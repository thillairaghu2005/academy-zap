"""learner pages: saved/archived marks and lesson notes

Revision ID: e2a1c0000002
Revises: e2a1c0000001
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e2a1c0000002"
down_revision = "e2a1c0000001"
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)
TIME = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "learner_mark",
        sa.Column("user_id", UUID, primary_key=True),
        sa.Column("kind", sa.String(10), primary_key=True),
        sa.Column("item_id", UUID, primary_key=True),
        sa.Column("created_at", TIME, nullable=False),
    )
    op.create_table(
        "learner_note",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("user_id", UUID, nullable=False),
        sa.Column("course_id", UUID, nullable=False),
        sa.Column("lesson_id", UUID, nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("position_seconds", sa.Integer(), nullable=True),
        sa.Column("created_at", TIME, nullable=False),
        sa.Column("updated_at", TIME, nullable=False),
    )
    op.create_index("ix_learner_note_user_id", "learner_note", ["user_id"])


def downgrade() -> None:
    op.drop_table("learner_note")
    op.drop_table("learner_mark")
