"""Course authoring. Staff only; any staff user may act on any course."""

import uuid

from fastapi import APIRouter

from content.services.authoring import AuthoringService
from platform_core.contracts.content import Course, CourseInput, SyllabusInput
from platform_core.core.deps import CurrentUser, DbSession, require_role
from platform_core.core.rbac import STAFF_ROLES

router = APIRouter(prefix="/studio", tags=["studio"], dependencies=[require_role(*STAFF_ROLES)])


@router.get("/courses", response_model=list[Course])
async def list_courses(session: DbSession) -> list[Course]:
    return await AuthoringService(session).list_courses()


@router.post("/courses", response_model=Course, status_code=201)
async def create_course(data: CourseInput, session: DbSession, current_user: CurrentUser) -> Course:
    return await AuthoringService(session).create_course(data, current_user.id)


@router.get("/courses/{course_id}", response_model=Course)
async def get_course(course_id: uuid.UUID, session: DbSession) -> Course:
    return await AuthoringService(session).get_course(course_id)


@router.put("/courses/{course_id}", response_model=Course)
async def update_course(course_id: uuid.UUID, data: CourseInput, session: DbSession) -> Course:
    return await AuthoringService(session).update_course(course_id, data)


@router.put("/courses/{course_id}/syllabus", response_model=Course)
async def save_syllabus(course_id: uuid.UUID, data: SyllabusInput, session: DbSession) -> Course:
    return await AuthoringService(session).save_syllabus(course_id, data)


@router.post("/courses/{course_id}/publish", response_model=Course)
async def publish(course_id: uuid.UUID, session: DbSession, current_user: CurrentUser) -> Course:
    return await AuthoringService(session).publish(course_id, current_user.id)


@router.post("/courses/{course_id}/unpublish", response_model=Course)
async def unpublish(course_id: uuid.UUID, session: DbSession, current_user: CurrentUser) -> Course:
    return await AuthoringService(session).unpublish(course_id, current_user.id)


@router.delete("/courses/{course_id}", status_code=204)
async def delete_course(course_id: uuid.UUID, session: DbSession) -> None:
    await AuthoringService(session).delete_course(course_id)
