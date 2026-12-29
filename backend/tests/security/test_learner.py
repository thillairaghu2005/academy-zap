"""Saved items and notes are private; search never shows draft or unpaid content."""

import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from commerce import access
from content.models import Course, Enrollment, Lesson, Module
from judge.models import Problem
from platform_core.core.repositories.user import UserRepository
from tests.conftest import register_and_login


async def _course(
    db: AsyncSession, title: str, *, status: str, price: int
) -> tuple[Course, Lesson]:
    course = Course(
        id=uuid.uuid4(),
        title=title,
        category="Testing",
        level="beginner",
        status=status,
        price_cents=price,
        instructor_user_id=uuid.uuid4(),
    )
    module = Module(id=uuid.uuid4(), course_id=course.id, title="One")
    lesson = Lesson(id=uuid.uuid4(), module_id=module.id, title=f"{title} zebra lesson")
    db.add(course)
    await db.flush()
    db.add(module)
    await db.flush()
    db.add(lesson)
    await db.commit()
    return course, lesson


async def _login(client: AsyncClient, email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {await register_and_login(client, email)}"}


@pytest.mark.asyncio
async def test_saved_items_and_notes_are_private(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course, lesson = await _course(db_session, "Open", status="published", price=0)
    lesson.is_preview = True
    await db_session.commit()
    mine = await _login(client, "mine@example.com")
    other = await _login(client, "other@example.com")

    marked = await client.put(f"/api/v1/me/marks/course/{course.id}", headers=mine)
    assert marked.status_code == 204
    note = await client.post(
        "/api/v1/me/notes",
        json={"lesson_id": str(lesson.id), "body": "private", "position_seconds": 12},
        headers=mine,
    )
    assert note.status_code == 201
    note_url = f"/api/v1/me/notes/{note.json()['id']}"

    assert (await client.get("/api/v1/me/saved", headers=other)).json()["courses"] == []
    assert (await client.get("/api/v1/me/notes", headers=other)).json() == []
    edited = await client.patch(note_url, json={"body": "mine now"}, headers=other)
    assert edited.status_code == 404
    assert (await client.delete(note_url, headers=other)).status_code == 404
    await client.delete(f"/api/v1/me/marks/course/{course.id}", headers=other)
    assert len((await client.get("/api/v1/me/saved", headers=mine)).json()["courses"]) == 1
    assert (await client.get("/api/v1/me/notes", headers=mine)).json()[0]["body"] == "private"
    assert (await client.get("/api/v1/me/notes")).status_code == 401


@pytest.mark.asyncio
async def test_search_and_writes_hide_draft_and_paid_content(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    paid, paid_lesson = await _course(db_session, "Paid", status="published", price=500)
    draft, draft_lesson = await _course(db_session, "Draft", status="draft", price=0)
    db_session.add(
        Problem(id=uuid.uuid4(), slug="z", title="zebra draft", difficulty="easy", statement="S")
    )
    await db_session.commit()
    headers = await _login(client, "reader@example.com")
    user = await UserRepository(db_session).get_by_email("reader@example.com")
    assert user is not None

    async def found() -> set[str]:
        response = await client.get("/api/v1/learner/search?q=zebra", headers=headers)
        assert response.status_code == 200
        return {hit["id"] for hit in response.json()}

    assert await found() == set()
    note = {"lesson_id": str(paid_lesson.id), "body": "x"}
    assert (await client.post("/api/v1/me/notes", json=note, headers=headers)).status_code == 403
    note["lesson_id"] = str(draft_lesson.id)
    assert (await client.post("/api/v1/me/notes", json=note, headers=headers)).status_code == 404
    for url in (f"course/{draft.id}", f"lesson/{draft_lesson.id}"):
        assert (await client.put(f"/api/v1/me/marks/{url}", headers=headers)).status_code == 404

    db_session.add(Enrollment(course_id=paid.id, user_id=user.id))
    await db_session.commit()
    assert await found() == set()  # enrolled, not paid

    await access.grant(db_session, user.id, paid.id, kind="course")
    await db_session.commit()
    assert await found() == {str(paid_lesson.id)}
