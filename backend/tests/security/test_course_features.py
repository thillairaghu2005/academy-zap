"""Access rules of quizzes, reviews and lesson Q&A: answers stay on the server until a
submission, only a pass completes, and only people who may open a lesson can post on it."""

import uuid
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from content.models import Course, Lesson, LessonProgress, Module
from platform_core.core.models.audit_log import AuditLog
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from tests.conftest import register_and_login

QUIZ = {
    "shuffle": True,
    "questions": [
        {
            "prompt": "2+2?",
            "multiple": False,
            "options": [
                {"text": "4", "correct": True, "explanation": "SECRET-WHY"},
                {"text": "5", "correct": False, "explanation": "too big"},
            ],
        }
    ],
}


async def _user(
    client: AsyncClient, db: AsyncSession, email: str, role: Role = Role.STUDENT
) -> dict[str, str]:
    token = await register_and_login(client, email)
    user = await UserRepository(db).get_by_email(email)
    assert user is not None
    user.role = role
    await db.commit()
    return {"Authorization": f"Bearer {token}"}


async def _course(db: AsyncSession) -> tuple[Course, Lesson]:
    course = Course(
        id=uuid.uuid4(),
        title="Free course",
        category="c",
        level="beginner",
        status="published",
        instructor_user_id=uuid.uuid4(),
    )
    module = Module(id=uuid.uuid4(), course_id=course.id, title="S")
    lesson = Lesson(id=uuid.uuid4(), module_id=module.id, title="Q", kind="quiz", quiz=QUIZ)
    db.add(course)
    await db.flush()
    db.add(module)
    await db.flush()
    db.add(lesson)
    await db.commit()
    return course, lesson


@pytest.mark.asyncio
async def test_quiz_answers_stay_secret_and_only_a_pass_completes(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course, lesson = await _course(db_session)
    learner = await _user(client, db_session, "q@example.com")
    url = f"/api/v1/lessons/{lesson.id}"

    async def submit(choice: int) -> Any:
        return await client.post(f"{url}/quiz", json={"answers": [[choice]]}, headers=learner)

    async def completed() -> bool:
        row = await db_session.scalar(
            select(LessonProgress.completed_at).where(LessonProgress.lesson_id == lesson.id)
        )
        return row is not None

    assert (await submit(0)).status_code == 403  # not enrolled
    await client.post(f"/api/v1/courses/{course.id}/enroll", headers=learner)

    for response in (
        await client.get(url, headers=learner),
        await client.get(f"/api/v1/courses/{course.id}", headers=learner),
    ):
        assert response.status_code == 200
        assert "SECRET-WHY" not in response.text
        assert '"correct"' not in response.text

    # The position endpoint cannot complete a quiz.
    skip = await client.post(f"{url}/progress", json={"position_seconds": 1}, headers=learner)
    assert skip.status_code == 422

    failed = await submit(1)
    assert failed.json()["passed"] is False
    assert "SECRET-WHY" not in failed.text  # a fail does not reveal the right answer
    assert not await completed()

    passed = await submit(0)
    assert passed.json()["passed"] is True
    assert "SECRET-WHY" in passed.text
    assert await completed()


@pytest.mark.asyncio
async def test_reviews_need_enrollment_and_hiding_is_staff_only(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course, _ = await _course(db_session)
    learner = await _user(client, db_session, "r@example.com")
    staff = await _user(client, db_session, "staff@example.com", Role.ADMIN)
    url = f"/api/v1/courses/{course.id}/reviews"
    review = {"rating": 4, "comment": "Good"}

    assert (await client.put(f"{url}/mine", json=review, headers=learner)).status_code == 403
    await client.post(f"/api/v1/courses/{course.id}/enroll", headers=learner)
    saved = await client.put(f"{url}/mine", json=review, headers=learner)
    again = await client.put(f"{url}/mine", json={**review, "rating": 2}, headers=learner)
    assert again.json()["id"] == saved.json()["id"]  # one each
    detail = (await client.get(f"/api/v1/courses/{course.id}", headers=learner)).json()
    assert (detail["rating"], detail["review_count"]) == (2.0, 1)

    hide = f"/api/v1/studio/reviews/{saved.json()['id']}/hidden"
    assert (await client.put(hide, json={"hidden": True}, headers=learner)).status_code == 403
    assert (await client.put(hide, json={"hidden": True}, headers=staff)).status_code == 200
    page = (await client.get(url, headers=learner)).json()
    assert (page["reviews"], page["review_count"]) == ([], 0)
    assert await db_session.scalar(select(AuditLog.id).where(AuditLog.action == "review.hide"))


@pytest.mark.asyncio
async def test_questions_follow_lesson_access(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course, lesson = await _course(db_session)
    learner = await _user(client, db_session, "a@example.com")
    outsider = await _user(client, db_session, "b@example.com")
    staff = await _user(client, db_session, "t@example.com", Role.AUTHOR)
    url = f"/api/v1/lessons/{lesson.id}/threads"
    question = {"title": "Why?", "body": "Explain"}
    await client.post(f"/api/v1/courses/{course.id}/enroll", headers=learner)

    assert (await client.post(url, json=question, headers=learner)).status_code == 204
    thread = (await client.get(url, headers=learner)).json()[0]
    assert thread["instructor_answered"] is False

    one = f"/api/v1/threads/{thread['id']}"
    assert (await client.get(url, headers=outsider)).status_code == 403
    assert (await client.post(url, json=question, headers=outsider)).status_code == 403
    assert (
        await client.post(f"{one}/replies", json={"body": "x"}, headers=outsider)
    ).status_code == 403
    assert (await client.put(f"{one}/vote", headers=outsider)).status_code == 403

    await client.post(f"{one}/replies", json={"body": "Because"}, headers=staff)
    await client.put(f"{one}/vote", headers=learner)
    await client.put(f"{one}/vote", headers=learner)
    thread = (await client.get(url, headers=learner)).json()[0]
    assert (thread["instructor_answered"], thread["upvotes"], thread["voted"]) == (True, 1, True)

    admin_url = f"/api/v1/studio/threads/{thread['id']}"
    assert (await client.delete(admin_url, headers=learner)).status_code == 403
    assert (await client.delete(admin_url, headers=staff)).status_code == 204
    assert (await client.get(url, headers=learner)).json() == []
