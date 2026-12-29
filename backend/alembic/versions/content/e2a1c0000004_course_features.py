"""quizzes, transcripts, course reviews and lesson Q&A

Revision ID: e2a1c0000004
Revises: e2a1c0000003
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e2a1c0000004"
down_revision = "e2a1c0000003"
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)


def _col(name: str, kind: sa.types.TypeEngine, *args: sa.ForeignKey) -> sa.Column:
    return sa.Column(name, kind, *args, nullable=False)


def _fk(name: str, target: str, *, nullable: bool = False) -> sa.Column:
    return sa.Column(name, UUID, sa.ForeignKey(target, ondelete="CASCADE"), nullable=nullable)


def _id() -> sa.Column:
    return sa.Column("id", UUID, primary_key=True)


def _created() -> sa.Column:
    return sa.Column(
        "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
    )


def upgrade() -> None:
    op.add_column("lesson", sa.Column("quiz", postgresql.JSONB(), nullable=True))
    op.add_column("lesson", sa.Column("transcript", sa.Text(), nullable=True))
    op.add_column("lesson", sa.Column("chapters", sa.Text(), nullable=True))
    op.create_table(
        "course_review",
        _id(),
        _fk("course_id", "course.id"),
        _col("user_id", UUID),
        _col("rating", sa.Integer()),
        _col("comment", sa.Text()),
        _col("hidden", sa.Boolean()),
        _created(),
        sa.UniqueConstraint("course_id", "user_id", name="uq_course_review_user"),
        sa.CheckConstraint("rating BETWEEN 1 AND 5", name="ck_course_review_rating"),
    )
    op.create_table(
        "lesson_thread",
        _id(),
        _fk("lesson_id", "lesson.id"),
        _col("user_id", UUID),
        _col("title", sa.String(200)),
        _col("body", sa.Text()),
        _created(),
    )
    op.create_index("ix_lesson_thread_lesson_id", "lesson_thread", ["lesson_id"])
    op.create_table(
        "lesson_reply",
        _id(),
        _fk("thread_id", "lesson_thread.id"),
        _col("user_id", UUID),
        _col("body", sa.Text()),
        _created(),
    )
    op.create_index("ix_lesson_reply_thread_id", "lesson_reply", ["thread_id"])
    op.create_table(
        "lesson_vote",
        _id(),
        _col("user_id", UUID),
        _fk("thread_id", "lesson_thread.id"),
        _fk("reply_id", "lesson_reply.id", nullable=True),
        sa.UniqueConstraint(
            "user_id",
            "thread_id",
            "reply_id",
            name="uq_lesson_vote",
            postgresql_nulls_not_distinct=True,
        ),
    )
    op.create_index("ix_lesson_vote_thread_id", "lesson_vote", ["thread_id"])


def downgrade() -> None:
    op.drop_table("lesson_vote")
    op.drop_table("lesson_reply")
    op.drop_table("lesson_thread")
    op.drop_table("course_review")
    op.drop_column("lesson", "chapters")
    op.drop_column("lesson", "transcript")
    op.drop_column("lesson", "quiz")
