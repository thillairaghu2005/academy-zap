"""add lesson video and captions keys

Revision ID: a1c2e3f4b5d6
Revises: c9d0e1f2a3b4
"""

import sqlalchemy as sa

from alembic import op

revision = "a1c2e3f4b5d6"
down_revision = "c9d0e1f2a3b4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("lesson", sa.Column("video_key", sa.String(500), nullable=True))
    op.add_column("lesson", sa.Column("captions_key", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("lesson", "captions_key")
    op.drop_column("lesson", "video_key")
