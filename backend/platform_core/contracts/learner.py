"""Learner-page contracts — mirror of `lib/contracts/learner.ts`."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from platform_core.contracts.content import CleanInput

MarkKind = Literal["course", "lesson", "archived"]


class SavedCourse(BaseModel):
    id: UUID
    title: str
    subtitle: str
    category: str
    level: str
    estimated_hours: float


class SavedLesson(BaseModel):
    id: UUID
    title: str
    course_id: UUID
    course_title: str


class Saved(BaseModel):
    courses: list[SavedCourse]
    lessons: list[SavedLesson]
    archived_course_ids: list[UUID]


class LessonNote(BaseModel):
    id: UUID
    course_id: UUID
    lesson_id: UUID
    course_title: str
    lesson_title: str
    body: str
    position_seconds: int | None
    updated_at: datetime


class NoteUpdate(CleanInput):
    body: str = Field(min_length=1, max_length=10_000)


class NoteInput(NoteUpdate):
    lesson_id: UUID
    position_seconds: int | None = Field(default=None, ge=0, le=1_000_000)


class LearnerSearchHit(BaseModel):
    id: UUID
    kind: Literal["course", "lesson", "problem"]
    title: str
    meta: str
    href: str
