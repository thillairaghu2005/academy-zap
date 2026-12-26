"""customers: support tickets, tags, notes, segments, set-password links, last active

Revision ID: d1e2f3a4b5c6
Revises: a1c2e3f4b5d6
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "d1e2f3a4b5c6"
down_revision = "a1c2e3f4b5d6"
branch_labels = None
depends_on = None


def _timestamp(name: str, *, nullable: bool = False, now: bool = False) -> sa.Column:
    default = sa.func.now() if now else None
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable, server_default=default)


def _uuid(name: str, *, nullable: bool = False, primary_key: bool = False) -> sa.Column:
    return sa.Column(
        name, postgresql.UUID(as_uuid=True), nullable=nullable, primary_key=primary_key
    )


def upgrade() -> None:
    op.add_column("user", _timestamp("last_active_at", nullable=True))
    op.create_table(
        "password_set_token",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        _uuid("user_id"),
        _timestamp("expires_at"),
        _timestamp("used_at", nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
    )
    op.create_index("password_set_token_user_id_idx", "password_set_token", ["user_id"])
    op.create_table(
        "user_tag",
        _uuid("user_id", primary_key=True),
        sa.Column("tag", sa.String(40), primary_key=True),
    )
    op.create_index("user_tag_tag_idx", "user_tag", ["tag"])
    op.create_table(
        "staff_note",
        _uuid("id", primary_key=True),
        _uuid("user_id"),
        _uuid("author_id"),
        sa.Column("body", sa.Text(), nullable=False),
        _timestamp("created_at"),
    )
    op.create_index("staff_note_user_id_idx", "staff_note", ["user_id"])
    op.create_table(
        "segment",
        _uuid("id", primary_key=True),
        sa.Column("name", sa.String(80), nullable=False, unique=True),
        sa.Column("filters", postgresql.JSONB(), nullable=False),
        _timestamp("created_at", now=True),
    )
    op.create_table(
        "support_ticket",
        sa.Column("number", sa.Integer(), sa.Identity(start=1001), primary_key=True),
        sa.Column("subject", sa.String(200), nullable=False),
        sa.Column("category", sa.String(20), nullable=False),
        sa.Column("priority", sa.String(10), nullable=False),
        sa.Column("status", sa.String(10), nullable=False),
        _uuid("created_by"),
        _uuid("assignee_id", nullable=True),
        _timestamp("created_at"),
        _timestamp("updated_at"),
    )
    op.create_index("support_ticket_created_by_idx", "support_ticket", ["created_by"])
    op.create_index("support_ticket_updated_at_idx", "support_ticket", ["updated_at"])
    op.create_table(
        "support_message",
        _uuid("id", primary_key=True),
        sa.Column("ticket_number", sa.Integer(), nullable=False),
        _uuid("author_id"),
        sa.Column("author_role", sa.String(10), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("internal_note", sa.Boolean(), nullable=False),
        _timestamp("created_at"),
        sa.ForeignKeyConstraint(
            ["ticket_number"], ["support_ticket.number"], ondelete="CASCADE"
        ),
    )
    op.create_index("support_message_ticket_number_idx", "support_message", ["ticket_number"])


def downgrade() -> None:
    for table in (
        "support_message",
        "support_ticket",
        "segment",
        "staff_note",
        "user_tag",
        "password_set_token",
    ):
        op.drop_table(table)
    op.drop_column("user", "last_active_at")
