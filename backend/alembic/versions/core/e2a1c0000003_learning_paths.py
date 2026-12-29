"""learning paths and path starts

Revision ID: e2a1c0000003
Revises: e2a1c0000002
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e2a1c0000003"
down_revision = "e2a1c0000002"
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)


def _col(name: str, kind: sa.types.TypeEngine) -> sa.Column:
    return sa.Column(name, kind, nullable=False)


def _now(name: str) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)


def upgrade() -> None:
    op.create_table(
        "learning_path",
        sa.Column("id", UUID, primary_key=True),
        _col("title", sa.String(200)),
        _col("role", sa.String(120)),
        _col("summary", sa.String(500)),
        _col("description", sa.Text()),
        _col("category", sa.String(80)),
        _col("difficulty", sa.String(20)),
        _col("credential_title", sa.String(200)),
        _col("skills", postgresql.ARRAY(sa.Text())),
        _col("course_ids", postgresql.ARRAY(UUID)),
        _col("status", sa.String(10)),
        _now("created_at"),
    )
    op.create_table(
        "learning_path_start",
        sa.Column(
            "path_id",
            UUID,
            sa.ForeignKey("learning_path.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("user_id", UUID, primary_key=True),
        _now("started_at"),
    )


def downgrade() -> None:
    op.drop_table("learning_path_start")
    op.drop_table("learning_path")
