"""Learning paths: `/paths` for learners, `/admin/paths` for staff (every write audited)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from content import read_api as content
from paths.models import LearningPath, PathStart
from platform_core.contracts import paths as c
from platform_core.core.deps import CurrentUser, DbSession, require_role
from platform_core.core.exceptions import ResourceNotFound, UnprocessableEntity
from platform_core.core.models.user import User
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rbac import STAFF_ROLES, Role
from platform_core.core.registry import register_subsystem
from platform_core.core.services.audit_log import AuditLogService

router = APIRouter(tags=["paths"])
StaffUser = Annotated[User, require_role(*STAFF_ROLES)]
_write_limit = Depends(CompatibleRateLimiter(times=10, seconds=60))


async def _courses(session: AsyncSession, path: LearningPath) -> list[c.PathCourse]:
    """The path's courses in order; deleted ones drop out."""
    # ponytail: one query per course; add a bulk read to content.read_api if paths get long.
    found = [await content.get_course(session, course_id) for course_id in path.course_ids]
    return [
        c.PathCourse(
            id=course.id,
            title=course.title,
            level=course.level,
            estimated_hours=float(course.estimated_hours),
            published=course.status == "published",
        )
        for course in found
        if course is not None
    ]


async def _view(
    session: AsyncSession, path: LearningPath, user: User, *, staff: bool = False
) -> c.LearningPath:
    """Learners see published courses only; the staff editor sees all of them."""
    courses = await _courses(session, path)
    published = [course for course in courses if course.published]
    started = await session.get(PathStart, (path.id, user.id))
    return c.LearningPath(
        id=path.id,
        title=path.title,
        role=path.role,
        summary=path.summary,
        category=path.category,
        difficulty=path.difficulty,
        skills=path.skills,
        course_count=len(published),
        total_hours=sum(course.estimated_hours for course in published),
        description=path.description,
        credential_title=path.credential_title,
        status=path.status,
        courses=courses if staff else published,
        started=started is not None,
    )


async def _path(session: AsyncSession, path_id: uuid.UUID, *, lock: bool = False) -> LearningPath:
    path = await session.get(LearningPath, path_id, with_for_update=lock)
    if path is None:
        raise ResourceNotFound("Learning path not found.")
    return path


async def _all(session: AsyncSession) -> list[LearningPath]:
    rows = await session.scalars(
        select(LearningPath).order_by(LearningPath.created_at, LearningPath.id)
    )
    return list(rows)


@router.get("/paths", response_model=list[c.PathSummary])
async def list_paths(session: DbSession) -> list[c.PathSummary]:
    summaries = []
    for path in await _all(session):
        if path.status != "published":
            continue
        courses = [course for course in await _courses(session, path) if course.published]
        summaries.append(
            c.PathSummary(
                id=path.id,
                title=path.title,
                role=path.role,
                summary=path.summary,
                category=path.category,
                difficulty=path.difficulty,
                skills=path.skills,
                course_count=len(courses),
                total_hours=sum(course.estimated_hours for course in courses),
            )
        )
    return summaries


@router.get("/paths/{path_id}", response_model=c.LearningPath)
async def get_path(path_id: uuid.UUID, session: DbSession, user: CurrentUser) -> c.LearningPath:
    path = await _path(session, path_id)
    # Staff can preview a draft.
    if path.status != "published" and Role(user.role) not in STAFF_ROLES:
        raise ResourceNotFound("Learning path not found.")
    return await _view(session, path, user)


@router.post("/paths/{path_id}/start", response_model=c.LearningPath, dependencies=[_write_limit])
async def start_path(path_id: uuid.UUID, session: DbSession, user: CurrentUser) -> c.LearningPath:
    """Records the start only: no enrollment, no entitlement."""
    path = await _path(session, path_id)
    if path.status != "published":
        raise ResourceNotFound("Learning path not found.")
    await session.execute(
        insert(PathStart).values(path_id=path.id, user_id=user.id).on_conflict_do_nothing()
    )
    await session.commit()
    return await _view(session, path, user)


# -- Staff ---------------------------------------------------------------------


async def _audit(session: AsyncSession, staff: User, action: str, path_id: uuid.UUID) -> None:
    """Commits, together with whatever the caller has pending."""
    await AuditLogService(session).record(
        actor_user_id=staff.id,
        action=f"path.{action}",
        resource_type="learning_path",
        resource_id=str(path_id),
    )


async def _check_courses(session: AsyncSession, course_ids: list[uuid.UUID]) -> None:
    for course_id in course_ids:
        if await content.get_course(session, course_id) is None:
            raise UnprocessableEntity("A course in this path does not exist.")


async def _check_publishable(session: AsyncSession, course_ids: list[uuid.UUID]) -> None:
    if not course_ids:
        raise UnprocessableEntity("A published path needs at least one course.")
    for course_id in course_ids:
        if await content.get_published_course(session, course_id) is None:
            raise UnprocessableEntity("Every course in a published path must be published.")


@router.get("/admin/paths", response_model=list[c.LearningPath])
async def list_all_paths(session: DbSession, staff: StaffUser) -> list[c.LearningPath]:
    return [await _view(session, path, staff, staff=True) for path in await _all(session)]


@router.post("/admin/paths", response_model=c.LearningPath, status_code=201)
async def create_path(body: c.PathInput, session: DbSession, staff: StaffUser) -> c.LearningPath:
    await _check_courses(session, body.course_ids)
    path = LearningPath(**body.model_dump())
    session.add(path)
    await session.flush()
    await _audit(session, staff, "create", path.id)
    return await _view(session, path, staff, staff=True)


@router.put("/admin/paths/{path_id}", response_model=c.LearningPath)
async def update_path(
    path_id: uuid.UUID, body: c.PathInput, session: DbSession, staff: StaffUser
) -> c.LearningPath:
    path = await _path(session, path_id, lock=True)
    await _check_courses(session, body.course_ids)
    if path.status == "published":
        await _check_publishable(session, body.course_ids)
    for field, value in body.model_dump().items():
        setattr(path, field, value)
    await _audit(session, staff, "update", path.id)
    return await _view(session, path, staff, staff=True)


@router.post("/admin/paths/{path_id}/publish", response_model=c.LearningPath)
async def publish_path(path_id: uuid.UUID, session: DbSession, staff: StaffUser) -> c.LearningPath:
    path = await _path(session, path_id, lock=True)
    await _check_publishable(session, path.course_ids)
    path.status = "published"
    await _audit(session, staff, "publish", path.id)
    return await _view(session, path, staff, staff=True)


@router.post("/admin/paths/{path_id}/unpublish", response_model=c.LearningPath)
async def unpublish_path(
    path_id: uuid.UUID, session: DbSession, staff: StaffUser
) -> c.LearningPath:
    path = await _path(session, path_id, lock=True)
    path.status = "draft"
    await _audit(session, staff, "unpublish", path.id)
    return await _view(session, path, staff, staff=True)


@router.delete("/admin/paths/{path_id}", status_code=204)
async def delete_path(path_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    await session.delete(await _path(session, path_id, lock=True))
    await _audit(session, staff, "delete", path_id)


register_subsystem("paths", router)
