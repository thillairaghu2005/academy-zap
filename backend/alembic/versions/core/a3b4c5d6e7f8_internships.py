"""internships: programs, applications, tasks, submissions, resources, check-ins, evaluations

Revision ID: a3b4c5d6e7f8
Revises: f2a3b4c5d6e7
Create Date: 2026-12-27
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "a3b4c5d6e7f8"
down_revision = "f2a3b4c5d6e7"
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)


def _col(name: str, kind: sa.types.TypeEngine, *, nullable: bool = False) -> sa.Column:
    return sa.Column(name, kind, nullable=nullable)


def _id() -> sa.Column:
    return sa.Column("id", UUID, primary_key=True)


def _child(name: str, table: str, *, nullable: bool = False) -> sa.Column:
    return sa.Column(
        name, UUID, sa.ForeignKey(f"{table}.id", ondelete="CASCADE"), nullable=nullable
    )


def _time(name: str, *, nullable: bool = False) -> sa.Column:
    return _col(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade() -> None:
    op.create_table(
        "internship_program",
        _id(),
        _col("title", sa.String(200)),
        _col("role", sa.String(200)),
        _col("summary", sa.Text()),
        _col("description", sa.Text()),
        _col("weekly_hours", sa.Integer()),
        _col("starts_on", sa.Date()),
        _col("ends_on", sa.Date()),
        _col("apply_by", sa.Date(), nullable=True),
        _col("seats", sa.Integer()),
        _col("stipend", sa.String(200), nullable=True),
        _col("skills", postgresql.ARRAY(sa.Text())),
        _col("milestones", postgresql.ARRAY(sa.Text())),
        _col("mentor_ids", postgresql.ARRAY(UUID)),
        _col("course_ids", postgresql.ARRAY(UUID)),
        _col("screening_problem_id", UUID, nullable=True),
        _col("screening_brief", sa.Text()),
        _col("status", sa.String(10)),
        _col("rubric", postgresql.JSONB()),
        _col("min_checkins", sa.Integer()),
        _col("min_final_score", sa.Integer()),
        _time("created_at"),
    )
    op.create_table(
        "internship_application",
        _id(),
        _child("program_id", "internship_program"),
        _col("user_id", UUID),
        _col("stage", sa.String(12)),
        _col("resume_key", sa.String(200)),
        _col("links", postgresql.ARRAY(sa.Text())),
        _col("note", sa.Text()),
        _col("next_step", sa.Text()),
        _time("next_step_at", nullable=True),
        _col("rating", sa.Integer(), nullable=True),
        _col("group_name", sa.String(40)),
        _col("notes", postgresql.JSONB()),
        _time("applied_at"),
        _time("updated_at"),
        _time("accepted_at", nullable=True),
        _col("certificate_id", sa.String(64), nullable=True),
        sa.UniqueConstraint("program_id", "user_id"),
    )
    op.create_index(
        "internship_application_user_id_idx", "internship_application", ["user_id"]
    )
    op.create_table(
        "internship_template",
        _id(),
        _child("program_id", "internship_program"),
        _col("title", sa.String(200)),
        _col("brief", sa.Text()),
        _col("acceptance", postgresql.ARRAY(sa.Text())),
        _col("priority", sa.String(6)),
        _col("week", sa.Integer()),
        _col("milestone", sa.Text()),
        _col("due_offset_days", sa.Integer()),
        _col("required", sa.Boolean()),
        _col("problem_id", UUID, nullable=True),
        _col("rubric", postgresql.JSONB()),
        _col("links", postgresql.JSONB()),
    )
    op.create_index("internship_template_program_id_idx", "internship_template", ["program_id"])
    op.create_table(
        "internship_task",
        _id(),
        _child("application_id", "internship_application"),
        _child("template_id", "internship_template"),
        _col("due_on", sa.Date()),
        _col("status", sa.String(12)),
        sa.UniqueConstraint("application_id", "template_id"),
    )
    op.create_index("internship_task_template_id_idx", "internship_task", ["template_id"])
    op.create_table(
        "internship_submission",
        _id(),
        _child("task_id", "internship_task"),
        _col("kind", sa.String(8)),
        _col("url", sa.String(500), nullable=True),
        _col("text", sa.Text()),
        _col("file_key", sa.String(200), nullable=True),
        _col("file_name", sa.String(200), nullable=True),
        _col("decision", sa.String(20), nullable=True),
        _col("feedback", sa.Text()),
        _col("scores", postgresql.JSONB()),
        _col("reviewer_id", UUID, nullable=True),
        _time("created_at"),
        _time("reviewed_at", nullable=True),
    )
    op.create_index("internship_submission_task_id_idx", "internship_submission", ["task_id"])
    op.create_table(
        "internship_resource",
        _id(),
        _child("program_id", "internship_program"),
        _child("application_id", "internship_application", nullable=True),
        _col("group_name", sa.String(40)),
        _col("title", sa.String(200)),
        _col("kind", sa.String(12)),
        _col("body", sa.Text()),
        _col("url", sa.String(500), nullable=True),
        _col("file_key", sa.String(200), nullable=True),
        _col("file_name", sa.String(200), nullable=True),
        _col("course_id", UUID, nullable=True),
        _col("week", sa.Integer()),
        _col("pinned", sa.Boolean()),
        _col("visible_from_week", sa.Integer(), nullable=True),
        _col("published", sa.Boolean()),
        _time("created_at"),
    )
    op.create_index("internship_resource_program_id_idx", "internship_resource", ["program_id"])
    op.create_table(
        "internship_checkin",
        _id(),
        _child("application_id", "internship_application"),
        _col("week", sa.Integer()),
        _col("done", sa.Text()),
        _col("next_up", sa.Text()),
        _col("blockers", sa.Text()),
        _col("replies", postgresql.JSONB()),
        _time("created_at"),
        sa.UniqueConstraint("application_id", "week"),
    )
    op.create_table(
        "internship_evaluation",
        sa.Column(
            "application_id",
            UUID,
            sa.ForeignKey("internship_application.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("kind", sa.String(8), primary_key=True),
        _col("scores", postgresql.JSONB()),
        _col("comment", sa.Text()),
        _col("author_id", UUID),
        _time("updated_at"),
    )


def downgrade() -> None:
    for table in (
        "evaluation",
        "checkin",
        "resource",
        "submission",
        "task",
        "template",
        "application",
        "program",
    ):
        op.drop_table(f"internship_{table}")
