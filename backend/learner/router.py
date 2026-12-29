"""Learner pages: saved items, notes and global search.

Every saved item and note is filtered by the caller's user id, so someone else's id answers 404.
"""

import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import ColumnElement, delete, exists, func, or_, select, true
from sqlalchemy.dialects.postgresql import insert

from commerce.access import is_staff
from commerce.models import Entitlement
from content.models import Course, Enrollment, Lesson, Module
from content.services.lesson import LessonService
from judge.models import Problem
from learner.models import Mark, Note
from platform_core.contracts import learner as c
from platform_core.core.deps import CurrentUser, DbSession, OptionalCurrentUser
from platform_core.core.exceptions import ResourceNotFound
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.registry import register_subsystem

router = APIRouter(tags=["learner"])
_write_limit = Depends(CompatibleRateLimiter(times=60, seconds=60))

_PUBLISHED = Course.status == "published"


# --- Saved and archived -------------------------------------------------------------------------


def _marked(user_id: uuid.UUID, kind: str) -> tuple[ColumnElement[bool], ...]:
    return (Mark.user_id == user_id, Mark.kind == kind)


@router.get("/me/saved", response_model=c.Saved)
async def saved(session: DbSession, user: CurrentUser) -> c.Saved:
    courses = await session.scalars(
        select(Course)
        .join(Mark, Mark.item_id == Course.id)
        .where(*_marked(user.id, "course"), _PUBLISHED)
        .order_by(Mark.created_at.desc())
    )
    lessons = await session.execute(
        select(Lesson.id, Lesson.title, Course.id, Course.title)
        .join(Module, Lesson.module_id == Module.id)
        .join(Course, Module.course_id == Course.id)
        .join(Mark, Mark.item_id == Lesson.id)
        .where(*_marked(user.id, "lesson"), _PUBLISHED)
        .order_by(Mark.created_at.desc())
    )
    archived = await session.scalars(select(Mark.item_id).where(*_marked(user.id, "archived")))
    return c.Saved(
        courses=[
            c.SavedCourse(
                id=course.id,
                title=course.title,
                subtitle=course.subtitle,
                category=course.category,
                level=course.level,
                estimated_hours=float(course.estimated_hours),
            )
            for course in courses
        ],
        lessons=[
            c.SavedLesson(id=lid, title=title, course_id=cid, course_title=course_title)
            for lid, title, cid, course_title in lessons.tuples()
        ],
        archived_course_ids=list(archived),
    )


@router.put("/me/marks/{kind}/{item_id}", status_code=204, dependencies=[_write_limit])
async def add_mark(
    kind: c.MarkKind, item_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> None:
    found = select(Course.id).where(Course.id == item_id, _PUBLISHED)
    if kind == "lesson":
        found = (
            select(Lesson.id)
            .join(Module, Lesson.module_id == Module.id)
            .join(Course, Module.course_id == Course.id)
            .where(Lesson.id == item_id, _PUBLISHED)
        )
    if await session.scalar(found) is None:
        raise ResourceNotFound("Not found.")
    await session.execute(
        insert(Mark).values(user_id=user.id, kind=kind, item_id=item_id).on_conflict_do_nothing()
    )
    await session.commit()


@router.delete("/me/marks/{kind}/{item_id}", status_code=204, dependencies=[_write_limit])
async def remove_mark(
    kind: c.MarkKind, item_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> None:
    await session.execute(delete(Mark).where(*_marked(user.id, kind), Mark.item_id == item_id))
    await session.commit()


# --- Notes --------------------------------------------------------------------------------------


async def _notes(
    session: DbSession, user_id: uuid.UUID, note_id: uuid.UUID | None = None
) -> list[c.LessonNote]:
    # ponytail: returns every note of the user (search and export run in the browser); page it
    # if anyone ever writes thousands.
    query = (
        select(Note, Lesson.title, Course.title)
        # Titles of unpublished or deleted content stay hidden; the note itself is the user's.
        .outerjoin(Course, (Course.id == Note.course_id) & _PUBLISHED)
        .outerjoin(Lesson, (Lesson.id == Note.lesson_id) & Course.id.is_not(None))
        .where(Note.user_id == user_id)
        .order_by(Note.updated_at.desc())
    )
    if note_id is not None:
        query = query.where(Note.id == note_id)
    return [
        c.LessonNote(
            id=note.id,
            course_id=note.course_id,
            lesson_id=note.lesson_id,
            course_title=course_title or "Unavailable course",
            lesson_title=lesson_title or "Unavailable lesson",
            body=note.body,
            position_seconds=note.position_seconds,
            updated_at=note.updated_at,
        )
        for note, lesson_title, course_title in await session.execute(query)
    ]


async def _own_note(session: DbSession, note_id: uuid.UUID, user_id: uuid.UUID) -> Note:
    note = await session.get(Note, note_id)
    if note is None or note.user_id != user_id:
        raise ResourceNotFound("Note not found.")
    return note


@router.get("/me/notes", response_model=list[c.LessonNote])
async def list_notes(session: DbSession, user: CurrentUser) -> list[c.LessonNote]:
    return await _notes(session, user.id)


@router.post(
    "/me/notes", response_model=c.LessonNote, status_code=201, dependencies=[_write_limit]
)
async def add_note(body: c.NoteInput, session: DbSession, user: CurrentUser) -> c.LessonNote:
    _, course = await LessonService(session).get_accessible_lesson(body.lesson_id, user.id)
    note = Note(user_id=user.id, course_id=course.id, **body.model_dump())
    session.add(note)
    await session.commit()
    return (await _notes(session, user.id, note.id))[0]


@router.patch("/me/notes/{note_id}", response_model=c.LessonNote, dependencies=[_write_limit])
async def edit_note(
    note_id: uuid.UUID, body: c.NoteUpdate, session: DbSession, user: CurrentUser
) -> c.LessonNote:
    note = await _own_note(session, note_id, user.id)
    note.body = body.body
    note.updated_at = datetime.now(UTC)
    await session.commit()
    return (await _notes(session, user.id, note.id))[0]


@router.delete("/me/notes/{note_id}", status_code=204, dependencies=[_write_limit])
async def delete_note(note_id: uuid.UUID, session: DbSession, user: CurrentUser) -> None:
    await session.delete(await _own_note(session, note_id, user.id))
    await session.commit()


# --- Search -------------------------------------------------------------------------------------


async def _lesson_access(session: DbSession, user_id: uuid.UUID) -> ColumnElement[bool]:
    """`LessonService.get_accessible_lesson` as a WHERE clause (published is checked apart)."""
    if await is_staff(session, user_id):
        return true()
    enrolled = exists().where(Enrollment.course_id == Course.id, Enrollment.user_id == user_id)
    paid = exists().where(
        Entitlement.user_id == user_id,
        Entitlement.product_id == Course.id,
        Entitlement.active.is_(True),
        or_(Entitlement.expires_at.is_(None), Entitlement.expires_at > datetime.now(UTC)),
    )
    return or_(Lesson.is_preview, enrolled & or_(Course.price_cents == 0, paid))


@router.get(
    "/learner/search",
    response_model=list[c.LearnerSearchHit],
    dependencies=[Depends(CompatibleRateLimiter(times=120, seconds=60))],
)
async def search(
    session: DbSession,
    user: OptionalCurrentUser,
    q: str = Query("", max_length=100, pattern=r"^[^\x00]*$"),
) -> list[c.LearnerSearchHit]:
    term = q.strip()
    if not term:
        return []

    def has(column: Any) -> ColumnElement[bool]:
        match: ColumnElement[bool] = column.icontains(term, autoescape=True)
        return match

    courses = await session.scalars(
        select(Course)
        .where(_PUBLISHED, or_(has(Course.title), has(Course.category)))
        .order_by(Course.title)
        .limit(5)
    )
    hits = [
        c.LearnerSearchHit(
            id=course.id,
            kind="course",
            title=course.title,
            meta=f"{course.category} · {course.level}",
            href=f"/courses/{course.id}",
        )
        for course in courses
    ]
    if user is not None:
        lessons = await session.execute(
            select(Lesson.id, Lesson.title, Course.id, Course.title)
            .join(Module, Lesson.module_id == Module.id)
            .join(Course, Module.course_id == Course.id)
            .where(_PUBLISHED, has(Lesson.title), await _lesson_access(session, user.id))
            .order_by(Lesson.title)
            .limit(5)
        )
        hits += [
            c.LearnerSearchHit(
                id=lesson_id,
                kind="lesson",
                title=title,
                meta=f"Lesson · {course_title}",
                href=f"/courses/{course_id}/learn?lesson={lesson_id}",
            )
            for lesson_id, title, course_id, course_title in lessons.tuples()
        ]
    problems = await session.scalars(
        select(Problem)
        .where(
            Problem.published.is_(True),
            or_(has(Problem.title), has(func.array_to_string(Problem.topics, " "))),
        )
        .order_by(Problem.title)
        .limit(5)
    )
    hits += [
        c.LearnerSearchHit(
            id=problem.id,
            kind="problem",
            title=problem.title,
            meta=" · ".join(["Problem", problem.difficulty, *problem.topics]),
            href=f"/judge/{problem.id}",
        )
        for problem in problems
    ]
    return hits


register_subsystem("learner", router)
