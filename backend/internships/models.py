"""Internship tables. User, course and problem ids are plain UUIDs (no cross-subsystem foreign
keys). An application in stage `accepted` is the intern's record."""

import uuid
from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from platform_core.core.db.base import Base


def _now() -> datetime:
    return datetime.now(UTC)


def _id() -> Mapped[uuid.UUID]:
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


def _uuid(*, index: bool = False) -> Mapped[uuid.UUID]:
    return mapped_column(UUID(as_uuid=True), nullable=False, index=index)


def _child(table: str, *, index: bool = True) -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True),
        ForeignKey(f"{table}.id", ondelete="CASCADE"),
        nullable=False,
        index=index,
    )


def _time() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), nullable=False, default=_now)


class Program(Base):
    __tablename__ = "internship_program"

    id: Mapped[uuid.UUID] = _id()
    title: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(200))
    summary: Mapped[str] = mapped_column(Text, default="")
    description: Mapped[str] = mapped_column(Text, default="")
    weekly_hours: Mapped[int] = mapped_column(Integer)
    starts_on: Mapped[date] = mapped_column(Date)
    ends_on: Mapped[date] = mapped_column(Date)
    apply_by: Mapped[date | None] = mapped_column(Date)
    seats: Mapped[int] = mapped_column(Integer)
    stipend: Mapped[str | None] = mapped_column(String(200))
    skills: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    milestones: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    mentor_ids: Mapped[list[uuid.UUID]] = mapped_column(ARRAY(UUID(as_uuid=True)), default=list)
    course_ids: Mapped[list[uuid.UUID]] = mapped_column(ARRAY(UUID(as_uuid=True)), default=list)
    screening_problem_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    screening_brief: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(10), default="draft")
    rubric: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    min_checkins: Mapped[int] = mapped_column(Integer, default=0)
    min_final_score: Mapped[int] = mapped_column(Integer, default=60)
    created_at: Mapped[datetime] = _time()


class Application(Base):
    __tablename__ = "internship_application"
    __table_args__ = (UniqueConstraint("program_id", "user_id"),)

    id: Mapped[uuid.UUID] = _id()
    program_id: Mapped[uuid.UUID] = _child("internship_program", index=False)
    user_id: Mapped[uuid.UUID] = _uuid(index=True)
    stage: Mapped[str] = mapped_column(String(12), default="applied")
    resume_key: Mapped[str] = mapped_column(String(200))
    links: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    note: Mapped[str] = mapped_column(Text, default="")
    next_step: Mapped[str] = mapped_column(Text, default="")
    next_step_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Staff only.
    rating: Mapped[int | None] = mapped_column(Integer)
    group: Mapped[str] = mapped_column("group_name", String(40), default="")
    notes: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    applied_at: Mapped[datetime] = _time()
    updated_at: Mapped[datetime] = _time()
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Set once: the certificate of this intern for this program.
    certificate_id: Mapped[str | None] = mapped_column(String(64))


class Template(Base):
    __tablename__ = "internship_template"

    id: Mapped[uuid.UUID] = _id()
    program_id: Mapped[uuid.UUID] = _child("internship_program")
    title: Mapped[str] = mapped_column(String(200))
    brief: Mapped[str] = mapped_column(Text, default="")
    acceptance: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    priority: Mapped[str] = mapped_column(String(6), default="medium")
    week: Mapped[int] = mapped_column(Integer, default=1)
    milestone: Mapped[str] = mapped_column(Text, default="")
    due_offset_days: Mapped[int] = mapped_column(Integer, default=7)
    required: Mapped[bool] = mapped_column(Boolean, default=True)
    problem_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    rubric: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    links: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)


class Task(Base):
    """One template assigned to one intern."""

    __tablename__ = "internship_task"
    __table_args__ = (UniqueConstraint("application_id", "template_id"),)

    id: Mapped[uuid.UUID] = _id()
    application_id: Mapped[uuid.UUID] = _child("internship_application", index=False)
    template_id: Mapped[uuid.UUID] = _child("internship_template")
    due_on: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(12), default="todo")


class Submission(Base):
    __tablename__ = "internship_submission"

    id: Mapped[uuid.UUID] = _id()
    task_id: Mapped[uuid.UUID] = _child("internship_task")
    kind: Mapped[str] = mapped_column(String(8))
    url: Mapped[str | None] = mapped_column(String(500))
    text: Mapped[str] = mapped_column(Text, default="")
    file_key: Mapped[str | None] = mapped_column(String(200))
    file_name: Mapped[str | None] = mapped_column(String(200))
    decision: Mapped[str | None] = mapped_column(String(20))
    feedback: Mapped[str] = mapped_column(Text, default="")
    scores: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_at: Mapped[datetime] = _time()
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Resource(Base):
    __tablename__ = "internship_resource"

    id: Mapped[uuid.UUID] = _id()
    program_id: Mapped[uuid.UUID] = _child("internship_program")
    application_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("internship_application.id", ondelete="CASCADE")
    )
    group: Mapped[str] = mapped_column("group_name", String(40), default="")
    title: Mapped[str] = mapped_column(String(200))
    kind: Mapped[str] = mapped_column(String(12))
    body: Mapped[str] = mapped_column(Text, default="")
    url: Mapped[str | None] = mapped_column(String(500))
    file_key: Mapped[str | None] = mapped_column(String(200))
    file_name: Mapped[str | None] = mapped_column(String(200))
    course_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    week: Mapped[int] = mapped_column(Integer, default=1)
    pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    visible_from_week: Mapped[int | None] = mapped_column(Integer)
    published: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = _time()


class Checkin(Base):
    __tablename__ = "internship_checkin"
    __table_args__ = (UniqueConstraint("application_id", "week"),)

    id: Mapped[uuid.UUID] = _id()
    application_id: Mapped[uuid.UUID] = _child("internship_application", index=False)
    week: Mapped[int] = mapped_column(Integer)
    done: Mapped[str] = mapped_column(Text)
    next: Mapped[str] = mapped_column("next_up", Text)
    blockers: Mapped[str] = mapped_column(Text, default="")
    replies: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    created_at: Mapped[datetime] = _time()


class Evaluation(Base):
    __tablename__ = "internship_evaluation"

    application_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("internship_application.id", ondelete="CASCADE"),
        primary_key=True,
    )
    kind: Mapped[str] = mapped_column(String(8), primary_key=True)
    scores: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    comment: Mapped[str] = mapped_column(Text, default="")
    author_id: Mapped[uuid.UUID] = _uuid()
    updated_at: Mapped[datetime] = _time()
