"""Studio authoring: staff only, drafts stay private, edits keep learners' progress."""

import uuid
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from content.models import Enrollment, Lesson, LessonProgress
from platform_core.core.models import AuditLog
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from tests.conftest import register_and_login

STUDIO = "/api/v1/studio/courses"
COURSE = {"title": "Networking", "category": "c", "level": "beginner"}


async def _user(
    client: AsyncClient, db_session: AsyncSession, role: Role
) -> tuple[uuid.UUID, dict[str, str]]:
    email = f"{role.value}-{uuid.uuid4().hex[:8]}@example.com"
    token = await register_and_login(client, email)
    user = await UserRepository(db_session).get_by_email(email)
    assert user is not None
    user.role = role
    await db_session.commit()
    return user.id, {"Authorization": f"Bearer {token}"}


def _article(title: str, **extra: Any) -> dict[str, Any]:
    return {"title": title, "kind": "article", "body": "Text.", **extra}


@pytest.mark.asyncio
@pytest.mark.parametrize("role", [Role.STUDENT, Role.INTERN])
async def test_learners_get_403(
    client: AsyncClient, db_session: AsyncSession, role: Role
) -> None:
    _, headers = await _user(client, db_session, role)
    url = f"{STUDIO}/{uuid.uuid4()}"
    for method, path, body in (
        ("GET", STUDIO, None),
        ("POST", STUDIO, COURSE),
        ("GET", url, None),
        ("PUT", url, COURSE),
        ("PUT", f"{url}/syllabus", {"sections": []}),
        ("POST", f"{url}/publish", None),
        ("POST", f"{url}/unpublish", None),
        ("DELETE", url, None),
    ):
        response = await client.request(method, path, json=body, headers=headers)
        assert response.status_code == 403, (method, path)


@pytest.mark.asyncio
async def test_publish_rules_and_drafts_are_private(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, staff = await _user(client, db_session, Role.AUTHOR)
    _, learner = await _user(client, db_session, Role.STUDENT)
    created = await client.post(STUDIO, json=COURSE, headers=staff)
    assert created.status_code == 201
    assert created.json()["status"] == "draft"
    url = f"{STUDIO}/{created.json()['id']}"

    async def save(*lessons: dict[str, Any]) -> dict[str, Any]:
        response = await client.put(
            f"{url}/syllabus",
            json={"sections": [{"title": "One", "lessons": list(lessons)}]},
            headers=staff,
        )
        assert response.status_code == 200, response.text
        return response.json()  # type: ignore[no-any-return]

    async def refused(word: str) -> None:
        response = await client.post(f"{url}/publish", headers=staff)
        assert response.status_code == 422
        assert word in response.json()["detail"]

    await refused("lesson")
    await save(_article("Empty", body="  "))
    await refused("Empty")
    await save({"title": "Clip", "kind": "video"})
    await refused("Clip")

    saved = await save(_article("Intro"))
    lesson_id = saved["syllabus"][0]["lessons"][0]["id"]
    public = f"/api/v1/courses/{saved['id']}"
    lesson_url = f"/api/v1/lessons/{lesson_id}"
    assert (await client.get(public, headers=learner)).status_code == 404
    assert (await client.get(lesson_url, headers=learner)).status_code == 404

    published = await client.post(f"{url}/publish", headers=staff)
    assert published.json()["status"] == "published"
    assert (await client.get(public, headers=learner)).status_code == 200
    assert (await client.put(url, json=COURSE, headers=staff)).status_code == 409
    assert (
        await client.put(f"{url}/syllabus", json={"sections": []}, headers=staff)
    ).status_code == 409
    assert (await client.delete(url, headers=staff)).status_code == 409

    assert (await client.post(f"{url}/unpublish", headers=staff)).json()["status"] == "draft"
    assert (await client.get(public, headers=learner)).status_code == 404
    actions = (
        await db_session.scalars(
            select(AuditLog.action).where(AuditLog.resource_id == saved["id"])
        )
    ).all()
    assert sorted(actions) == ["course.publish", "course.unpublish"]
    assert (await client.delete(url, headers=staff)).status_code == 204
    assert (await client.get(url, headers=staff)).status_code == 404


@pytest.mark.asyncio
async def test_syllabus_save_keeps_ids_files_and_progress(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, staff = await _user(client, db_session, Role.ADMIN)
    learner_id, _ = await _user(client, db_session, Role.STUDENT)
    course_id = (await client.post(STUDIO, json=COURSE, headers=staff)).json()["id"]
    url = f"{STUDIO}/{course_id}"

    async def save(sections: list[dict[str, Any]]) -> Any:
        return await client.put(f"{url}/syllabus", json={"sections": sections}, headers=staff)

    first = (
        await save(
            [
                {"title": "Old", "lessons": [{"title": "Clip", "kind": "video"}]},
                {"title": "Keep", "lessons": [_article("Read"), _article("Drop")]},
            ]
        )
    ).json()["syllabus"]
    old, keep = first
    clip_id, read_id = old["lessons"][0]["id"], keep["lessons"][0]["id"]

    clip = await db_session.get(Lesson, uuid.UUID(clip_id))
    assert clip is not None
    clip.video_key, clip.captions_key, clip.duration_seconds = "v", "c", 60
    db_session.add(Enrollment(course_id=uuid.UUID(course_id), user_id=learner_id))
    db_session.add(
        LessonProgress(lesson_id=clip.id, user_id=learner_id, last_position_seconds=30)
    )
    await db_session.commit()

    # "Clip" leaves a section that is being removed; "Drop" is omitted.
    response = await save(
        [
            {
                "id": keep["id"],
                "title": "Keep",
                "lessons": [
                    _article("Read", id=read_id),
                    {"id": clip_id, "title": "Clip 2", "kind": "video"},
                ],
            },
            {"title": "New", "lessons": []},
        ]
    )
    assert response.status_code == 200, response.text
    syllabus = response.json()["syllabus"]
    assert [s["title"] for s in syllabus] == ["Keep", "New"]
    assert [x["id"] for x in syllabus[0]["lessons"]] == [read_id, clip_id]
    moved = syllabus[0]["lessons"][1]
    assert (moved["has_video"], moved["has_captions"], moved["duration_seconds"]) == (
        True,
        True,
        60,
    )
    assert await db_session.scalar(select(LessonProgress.last_position_seconds)) == 30
    assert len((await db_session.scalars(select(Lesson.id))).all()) == 2

    foreign = await save([{"id": str(uuid.uuid4()), "title": "X", "lessons": []}])
    assert foreign.status_code == 422
    assert (await client.delete(url, headers=staff)).status_code == 409  # enrolled
    assert course_id in [c["id"] for c in (await client.get(STUDIO, headers=staff)).json()]
