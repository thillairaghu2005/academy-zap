"""mentors, interview practice and user profiles

Revision ID: e2a1c0000006
Revises: e2a1c0000005
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e2a1c0000006"
down_revision = "e2a1c0000005"
branch_labels = None
depends_on = None


def _id() -> sa.Column:
    return sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True)


def _text_list(name: str) -> sa.Column:
    return sa.Column(name, postgresql.ARRAY(sa.Text()), nullable=False)


def _created() -> sa.Column:
    return sa.Column(
        "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
    )


def upgrade() -> None:
    op.create_table(
        "practice_mentor",
        _id(),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(200), nullable=False),
        sa.Column("company", sa.String(200), nullable=False),
        sa.Column("years_experience", sa.Integer(), nullable=False),
        sa.Column("bio", sa.Text(), nullable=False),
        _text_list("skills"),
        _text_list("languages"),
        sa.Column("office_hours", sa.String(200), nullable=False),
        sa.Column("published", sa.Boolean(), nullable=False),
        _created(),
    )
    op.create_table(
        "practice_interview",
        _id(),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column("format", sa.String(200), nullable=False),
        _text_list("questions"),
        sa.Column("published", sa.Boolean(), nullable=False),
        _created(),
    )
    op.create_table(
        "practice_profile",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("headline", sa.String(200), nullable=False),
        sa.Column("bio", sa.Text(), nullable=False),
        sa.Column("links", postgresql.JSONB(), nullable=False),
        _text_list("skills"),
        sa.Column("photo_key", sa.String(200)),
        sa.Column("public", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("handle", sa.String(30), unique=True),
        sa.Column("public_name", sa.String(120), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("practice_profile")
    op.drop_table("practice_interview")
    op.drop_table("practice_mentor")
