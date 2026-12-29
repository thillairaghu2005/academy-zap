"""Studio authoring: course CRUD, syllabus save, publish and unpublish.

Callers are already staff (route guard); any staff user may act on any course.
"""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from commerce.access import has_grants
from content.models import Course, Enrollment, Lesson, Module
from content.services.course import course_contract
from platform_core.contracts.content import Course as CourseContract
from platform_core.contracts.content import CourseInput, Quiz, SyllabusInput
from platform_core.core.exceptions import ConflictError, ResourceNotFound, UnprocessableEntity
from platform_core.core.services.audit_log import AuditLogService
from platform_core.core.services.identity import IdentityService

_WITH_SYLLABUS = selectinload(Course.modules).selectinload(Module.lessons)


class AuthoringService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._identity = IdentityService(session)

    async def list_courses(self) -> list[CourseContract]:
        # ponytail: unpaginated (the client expects a plain list); paginate when the catalog grows.
        result = await self._session.execute(
            select(Course)
            .order_by(Course.updated_at.desc())
            .options(_WITH_SYLLABUS)
            .execution_options(populate_existing=True)
        )
        return [await self._contract(row) for row in result.scalars().all()]

    async def get_course(self, course_id: uuid.UUID) -> CourseContract:
        return await self._contract(await self._load(course_id))

    async def create_course(self, data: CourseInput, user_id: uuid.UUID) -> CourseContract:
        row = Course(**data.model_dump(), instructor_user_id=user_id)
        self._session.add(row)
        await self._session.commit()
        return await self.get_course(row.id)

    async def update_course(self, course_id: uuid.UUID, data: CourseInput) -> CourseContract:
        row = await self._load_draft(course_id)
        for field, value in data.model_dump().items():
            setattr(row, field, value)
        await self._session.commit()
        return await self.get_course(course_id)

    async def save_syllabus(self, course_id: uuid.UUID, data: SyllabusInput) -> CourseContract:
        """Updates by id: recreating a lesson would cascade away learners' progress."""
        row = await self._load_draft(course_id)
        modules = {m.id: m for m in row.modules}
        lessons = {lesson.id: lesson for m in row.modules for lesson in m.lessons}

        section_ids = [s.id for s in data.sections if s.id is not None]
        lesson_ids = [x.id for s in data.sections for x in s.lessons if x.id is not None]
        for given, known, name in (
            (section_ids, modules, "section"),
            (lesson_ids, lessons, "lesson"),
        ):
            if len(given) != len(set(given)) or not set(given) <= known.keys():
                raise UnprocessableEntity(f"Unknown or repeated {name} id for this course.")

        kept: list[Module] = []
        for position, section in enumerate(data.sections):
            module = modules[section.id] if section.id else Module(lessons=[])
            module.title, module.position = section.title, position
            ordered: list[Lesson] = []
            for index, spec in enumerate(section.lessons):
                lesson = lessons[spec.id] if spec.id else Lesson(duration_seconds=0)
                lesson.title, lesson.kind, lesson.position = spec.title, spec.kind, index
                lesson.is_preview, lesson.preview_body = spec.is_preview, spec.body
                video = spec.kind == "video"
                lesson.transcript = spec.transcript if video else None
                lesson.chapters = spec.chapters if video else None
                is_quiz = spec.kind == "quiz"
                lesson.quiz = spec.quiz.model_dump() if is_quiz and spec.quiz else None
                if is_quiz:
                    lesson.preview_body = None
                if not video:
                    lesson.duration_seconds = 0
                    lesson.video_key = lesson.captions_key = None
                ordered.append(lesson)
            # Moves lessons out of their old section, so removing that section keeps them.
            module.lessons = ordered
            kept.append(module)
        # delete-orphan removes whatever is no longer listed.
        row.modules = kept
        row.updated_at = func.now()
        await self._session.commit()
        return await self.get_course(course_id)

    async def publish(self, course_id: uuid.UUID, actor_id: uuid.UUID) -> CourseContract:
        row = await self._load(course_id, lock=True)
        if row.status != "published":
            _check_publishable(row)
            await self._set_status(row, "published", "course.publish", actor_id)
        return await self.get_course(course_id)

    async def unpublish(self, course_id: uuid.UUID, actor_id: uuid.UUID) -> CourseContract:
        row = await self._load(course_id, lock=True)
        if row.status == "published":
            await self._set_status(row, "draft", "course.unpublish", actor_id)
        return await self.get_course(course_id)

    async def delete_course(self, course_id: uuid.UUID) -> None:
        row = await self._load_draft(course_id)
        enrolled = await self._session.scalar(
            select(Enrollment.user_id).where(Enrollment.course_id == course_id).limit(1)
        )
        if enrolled is not None:
            raise ConflictError("This course has enrolled learners and cannot be deleted.")
        if await has_grants(self._session, course_id):
            raise ConflictError("Someone has been granted this course, so it cannot be deleted.")
        await self._session.delete(row)
        await self._session.commit()

    async def _set_status(
        self, row: Course, status: str, action: str, actor_id: uuid.UUID
    ) -> None:
        row.status = status
        # record() commits, so the status change and its audit entry land together.
        await AuditLogService(self._session).record(
            actor_user_id=actor_id,
            action=action,
            resource_type="course",
            resource_id=str(row.id),
        )

    async def _load(self, course_id: uuid.UUID, *, lock: bool = False) -> Course:
        statement = (
            select(Course)
            .where(Course.id == course_id)
            .options(_WITH_SYLLABUS)
            .execution_options(populate_existing=True)
        )
        if lock:
            # Serialises edits against publish, delete and new enrollments.
            statement = statement.with_for_update()
        row = (await self._session.execute(statement)).scalar_one_or_none()
        if row is None:
            raise ResourceNotFound("Course not found.")
        return row

    async def _load_draft(self, course_id: uuid.UUID) -> Course:
        row = await self._load(course_id, lock=True)
        if row.status == "published":
            raise ConflictError("Unpublish this course before changing it.")
        return row

    async def _contract(self, row: Course) -> CourseContract:
        instructor = await self._identity.get_public_identity(row.instructor_user_id)
        return course_contract(
            row, instructor.display_name if instructor else "", all_bodies=True
        )


def _check_publishable(row: Course) -> None:
    lessons = [
        lesson
        for module in sorted(row.modules, key=lambda m: m.position)
        for lesson in sorted(module.lessons, key=lambda x: x.position)
    ]
    if not lessons:
        raise UnprocessableEntity("Add at least one lesson before publishing.")
    for lesson in lessons:
        if lesson.kind == "article" and not (lesson.preview_body or "").strip():
            raise UnprocessableEntity(f'Article lesson "{lesson.title}" has no text.')
        if lesson.kind == "video" and not lesson.video_key:
            raise UnprocessableEntity(f'Video lesson "{lesson.title}" has no video.')
        if lesson.kind == "quiz":
            _check_quiz(lesson)


def _check_quiz(lesson: Lesson) -> None:
    quiz = Quiz.model_validate(lesson.quiz or {})
    problem = None
    if not quiz.questions:
        problem = "has no questions"
    for number, question in enumerate(quiz.questions, 1):
        right = sum(option.correct for option in question.options)
        if not question.prompt:
            problem = f"question {number} has no text"
        elif len(question.options) < 2 or not all(o.text for o in question.options):
            problem = f"question {number} needs at least two filled-in answers"
        elif right == 0 or (not question.multiple and right != 1):
            problem = f"question {number} has the wrong number of correct answers"
    if problem:
        raise UnprocessableEntity(f'Quiz lesson "{lesson.title}": {problem}.')
