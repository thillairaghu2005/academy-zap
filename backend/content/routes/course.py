import uuid
from typing import Literal

from fastapi import APIRouter, Query

from content.schemas.course import Course, CourseListResponse
from content.schemas.lesson import LessonContent
from content.schemas.progress import CourseProgress, LessonProgressInput, MyLearningItem
from content.services.course import CourseService
from content.services.enrollment import EnrollmentService, ProgressService
from content.services.lesson import LessonService
from platform_core.contracts.content import CareerTrack, CourseFormat, CourseLevel, Enrollment
from platform_core.core.deps import CurrentUser, DbSession, RedisClient

router = APIRouter(tags=["content"])

NO_NUL = r"^[^\x00]*$"


@router.get("/me/enrollments", response_model=list[MyLearningItem])
async def list_my_learning(session: DbSession, current_user: CurrentUser) -> list[MyLearningItem]:
    return await EnrollmentService(session).list_my_learning(current_user.id)


@router.get("/courses", response_model=CourseListResponse)
async def list_courses(
    session: DbSession,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0, le=1_000_000),
    # Postgres rejects NUL in text, so it is refused here rather than surfacing as a 500.
    q: str | None = Query(None, max_length=200, pattern=NO_NUL),
    category: str | None = Query(None, max_length=80, pattern=NO_NUL),
    level: CourseLevel | None = None,
    price: Literal["free", "paid"] | None = None,
    format: CourseFormat | None = None,
    career_track: CareerTrack | None = None,
    project_based: bool = False,
    certificate: bool = False,
    # Not a Literal: sorts with no data behind them yet (rated, recommended) fall back to newest.
    sort: str = Query("newest", max_length=20),
) -> CourseListResponse:
    return await CourseService(session).list_courses(
        limit=limit,
        offset=offset,
        q=q,
        category=category,
        level=level,
        price=price,
        format=format,
        career_track=career_track,
        project_based=project_based,
        certificate=certificate,
        sort=sort,
    )


@router.get("/courses/{course_id}", response_model=Course)
async def get_course(
    course_id: uuid.UUID, session: DbSession, _current_user: CurrentUser
) -> Course:
    return await CourseService(session).get_course(course_id)


@router.post("/courses/{course_id}/enroll", response_model=Enrollment, status_code=201)
async def enroll(course_id: uuid.UUID, session: DbSession, current_user: CurrentUser) -> Enrollment:
    return await EnrollmentService(session).enroll(course_id, current_user.id)


@router.get("/courses/{course_id}/progress", response_model=CourseProgress)
async def get_progress(
    course_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> CourseProgress:
    return await ProgressService(session).get_progress(
        course_id, current_user.id
    )


@router.post("/lessons/{lesson_id}/progress", response_model=CourseProgress)
async def record_progress(
    lesson_id: uuid.UUID,
    data: LessonProgressInput,
    session: DbSession,
    redis: RedisClient,
    current_user: CurrentUser,
) -> CourseProgress:
    return await ProgressService(session, redis).record_lesson_progress(
        lesson_id, current_user.id, data
    )


@router.get("/lessons/{lesson_id}", response_model=LessonContent)
async def get_lesson(
    lesson_id: uuid.UUID, session: DbSession, current_user: CurrentUser
) -> LessonContent:
    """Enrollment-gated lesson content (slice 02 §2) — never trusts a client-supplied identity."""
    return await LessonService(session).get_lesson_content(
        lesson_id, current_user.id
    )
