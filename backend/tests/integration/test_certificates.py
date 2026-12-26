"""Course completion -> one signed certificate, through the real outbox and gamification worker."""

import uuid
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

import fakeredis
import pytest
from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

import platform_core.bus.worker as worker_module
from content.models import Course, Enrollment, Lesson, Module
from gamification.repositories.ledger import LedgerRepository
from gamification.services.event_processor import GamificationEventProcessor
from platform_core.events.schema import CourseCompletedEvent
from tests.conftest import drain_outbox_for_test, register_and_login


async def _course(db_session: AsyncSession, *, certificate: bool) -> tuple[Course, Lesson]:
    course = Course(
        id=uuid.uuid4(),
        title="Certified Course",
        category="web_development",
        level="beginner",
        instructor_user_id=uuid.uuid4(),
        status="published",
        certificate_included=certificate,
    )
    module = Module(id=uuid.uuid4(), course_id=course.id, title="Module 1", position=0)
    lesson = Lesson(
        id=uuid.uuid4(), module_id=module.id, title="Lesson 1", kind="article", duration_seconds=10
    )
    db_session.add_all([course, module, lesson])
    await db_session.commit()
    return course, lesson


async def _finish(client: AsyncClient, headers: dict[str, str], lesson_id: uuid.UUID) -> None:
    response = await client.post(
        f"/api/v1/lessons/{lesson_id}/progress", headers=headers, json={"position_seconds": 10}
    )
    assert response.status_code == 200
    assert response.json()["enrollment"]["status"] == "completed"


async def _enroll(
    client: AsyncClient, db_session: AsyncSession, headers: dict[str, str], course: Course
) -> None:
    await client.post(f"/api/v1/courses/{course.id}/enroll", headers=headers)
    # Finishing moments after enrolling trips the integrity gate, which flags the certificate.
    await db_session.execute(
        update(Enrollment).values(enrolled_at=datetime.now(UTC) - timedelta(hours=1))
    )
    await db_session.commit()


@pytest.fixture
def run_worker(
    db_session: AsyncSession, redis: fakeredis.FakeAsyncRedis, monkeypatch: pytest.MonkeyPatch
) -> Callable[[], Awaitable[int]]:
    @asynccontextmanager
    async def _session_scope() -> AsyncGenerator[AsyncSession]:
        yield db_session

    monkeypatch.setattr(worker_module, "get_redis_client", lambda: redis)
    monkeypatch.setattr(worker_module, "session_scope", _session_scope)

    async def _run() -> int:
        await drain_outbox_for_test(db_session, redis)
        return await worker_module.poll_gamification_events({})

    return _run


async def _login(client: AsyncClient, email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {await register_and_login(client, email)}"}


@pytest.mark.asyncio
async def test_completion_issues_one_verifiable_private_certificate(
    client: AsyncClient, db_session: AsyncSession, run_worker: Callable[[], Awaitable[int]]
) -> None:
    course, lesson = await _course(db_session, certificate=True)
    headers = await _login(client, "cert@example.com")
    await _enroll(client, db_session, headers, course)
    await _finish(client, headers, lesson.id)
    await run_worker()

    [certificate] = (await client.get("/api/v1/me/certificates", headers=headers)).json()
    assert certificate["course_id"] == str(course.id)
    assert certificate["course_title"] == "Certified Course"
    assert certificate["status"] == "verified"
    verify = await client.get(f"/api/v1/verify/{certificate['credential_id']}")
    assert verify.status_code == 200
    assert verify.json()["badge_name"] == "Certified Course"

    # It is not a badge: the wall holds only the first-course badge.
    badges = (await client.get("/api/v1/me/badges", headers=headers)).json()
    assert [badge["badge_id"] for badge in badges] == ["first_course_completed"]
    user_id = uuid.UUID(verify.json()["subject"]["user_id"])
    ledger = LedgerRepository(db_session)
    xp = sum(entry.xp_delta for entry in await ledger.list_for_user(user_id))

    # Unpublish, add a lesson, republish, finish again: no error, no second award.
    added = Lesson(
        id=uuid.uuid4(),
        module_id=lesson.module_id,
        title="Lesson 2",
        kind="article",
        duration_seconds=10,
        position=1,
    )
    db_session.add(added)
    await db_session.commit()
    # A partial report first puts the enrollment back to "active", so completion fires again.
    await client.post(
        f"/api/v1/lessons/{added.id}/progress", headers=headers, json={"position_seconds": 5}
    )
    await _finish(client, headers, added.id)
    await run_worker()
    assert sum(entry.xp_delta for entry in await ledger.list_for_user(user_id)) == xp

    # The same completion under a fresh idempotency key still finds the existing certificate.
    await GamificationEventProcessor(db_session).process(
        CourseCompletedEvent(
            user_id=user_id,
            idempotency_key=f"replay:{uuid.uuid4()}",
            session_fingerprint=f"auth:{user_id}",
            course_id=course.id,
            category=course.category,
            time_spent_seconds=10,
        )
    )
    await db_session.commit()
    listed = (await client.get("/api/v1/me/certificates", headers=headers)).json()
    assert [item["credential_id"] for item in listed] == [certificate["credential_id"]]

    other = await _login(client, "cert-other@example.com")
    assert (await client.get("/api/v1/me/certificates", headers=other)).json() == []


@pytest.mark.asyncio
async def test_course_without_certificate_issues_none(
    client: AsyncClient, db_session: AsyncSession, run_worker: Callable[[], Awaitable[int]]
) -> None:
    course, lesson = await _course(db_session, certificate=False)
    headers = await _login(client, "nocert@example.com")
    await _enroll(client, db_session, headers, course)
    await _finish(client, headers, lesson.id)
    assert await run_worker() >= 1

    assert (await client.get("/api/v1/me/certificates", headers=headers)).json() == []


@pytest.mark.asyncio
async def test_removing_the_unfinished_lesson_lets_the_course_complete(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course, lesson = await _course(db_session, certificate=False)
    extra = Lesson(
        id=uuid.uuid4(), module_id=lesson.module_id, title="Lesson 2", kind="article", position=1
    )
    db_session.add(extra)
    await db_session.commit()
    headers = await _login(client, "stuck@example.com")
    await _enroll(client, db_session, headers, course)
    url = f"/api/v1/lessons/{lesson.id}/progress"
    first = await client.post(url, headers=headers, json={"position_seconds": 10})
    assert first.json()["enrollment"]["status"] == "active"

    await db_session.delete(extra)
    await db_session.commit()
    await _finish(client, headers, lesson.id)
