"""Video upload and playback: staff-only tickets, keys bound to their lesson, paid playback
refused until granted and again once revoked. Presigning is offline; only the S3 network calls
are stubbed, at `_s3_call`."""

import uuid
from typing import Any

import pytest
from botocore.exceptions import ClientError
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from commerce import access
from content.models import Course, Enrollment, Lesson, Module
from content.services import media
from platform_core.core.config import settings
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from tests.conftest import register_and_login


@pytest.fixture
def bucket(monkeypatch: pytest.MonkeyPatch) -> dict[str, dict[str, Any]]:
    objects: dict[str, dict[str, Any]] = {}

    async def fake(method: str, **kwargs: Any) -> Any:
        if method != "head_object":
            return {}
        if kwargs["Key"] not in objects:
            raise ClientError({"Error": {"Code": "404"}}, "HeadObject")
        return objects[kwargs["Key"]]

    monkeypatch.setattr(media, "_s3_call", fake)
    return objects


async def _user(
    client: AsyncClient, db: AsyncSession, email: str, role: Role = Role.STUDENT
) -> tuple[uuid.UUID, dict[str, str]]:
    token = await register_and_login(client, email)
    user = await UserRepository(db).get_by_email(email)
    assert user is not None
    user.role = role
    await db.commit()
    return user.id, {"Authorization": f"Bearer {token}"}


async def _course(db: AsyncSession) -> tuple[Course, list[Lesson]]:
    """A paid draft with two video lessons and one article."""
    course = Course(
        id=uuid.uuid4(),
        title="Paid course",
        category="c",
        level="beginner",
        price_cents=100,
        status="draft",
        instructor_user_id=uuid.uuid4(),
    )
    module = Module(id=uuid.uuid4(), course_id=course.id, title="S")
    lessons = [
        Lesson(id=uuid.uuid4(), module_id=module.id, title="L", kind=kind, position=i)
        for i, kind in enumerate(("video", "video", "article"))
    ]
    db.add(course)
    await db.flush()
    db.add(module)
    await db.flush()
    db.add_all(lessons)
    await db.commit()
    return course, lessons


def _ticket(kind: str = "video", content_type: str = "video/mp4", size: int = 1000) -> Any:
    return {"kind": kind, "content_type": content_type, "size_bytes": size}


@pytest.mark.asyncio
async def test_upload_is_staff_only_and_validated(
    client: AsyncClient, db_session: AsyncSession, bucket: dict[str, dict[str, Any]]
) -> None:
    course, (first, second, article) = await _course(db_session)
    _, student = await _user(client, db_session, "s@example.com")
    _, author = await _user(client, db_session, "a@example.com", Role.AUTHOR)
    url = f"/api/v1/studio/lessons/{first.id}/upload"

    assert (await client.post(url, json=_ticket(), headers=student)).status_code == 403
    for bad in (
        _ticket(content_type="video/webm"),
        _ticket(size=settings.MAX_VIDEO_BYTES + 1),
        _ticket("captions", "video/mp4"),
        _ticket("captions", "text/vtt", media.MAX_CAPTIONS_BYTES + 1),
    ):
        assert (await client.post(url, json=bad, headers=author)).status_code == 422
    article_url = f"/api/v1/studio/lessons/{article.id}/upload"
    assert (await client.post(article_url, json=_ticket(), headers=author)).status_code == 422

    ticket = (await client.post(url, json=_ticket(), headers=author)).json()
    key = ticket["key"]
    assert key.startswith(f"lessons/{first.id}/video/")
    assert ticket["fields"]["key"] == key
    assert ticket["fields"]["Content-Type"] == "video/mp4"

    async def confirm(lesson: Lesson, key: str, kind: str = "video", **extra: Any) -> int:
        response = await client.post(
            f"/api/v1/studio/lessons/{lesson.id}/upload/confirm",
            json={"kind": kind, "key": key, **extra},
            headers=author,
        )
        return response.status_code

    assert await confirm(first, key, duration_seconds=60) == 422  # not uploaded yet
    bucket[key] = {"ContentType": "video/mp4", "ContentLength": 1000}
    assert await confirm(second, key, duration_seconds=60) == 422  # another lesson's key
    assert await confirm(first, key, "captions") == 422  # wrong kind
    assert await confirm(first, key) == 422  # no duration
    bucket[key]["ContentLength"] = settings.MAX_VIDEO_BYTES + 1
    assert await confirm(first, key, duration_seconds=60) == 422
    bucket[key] = {"ContentType": "text/html", "ContentLength": 1000}
    assert await confirm(first, key, duration_seconds=60) == 422
    bucket[key]["ContentType"] = "video/mp4"
    assert await confirm(first, key, duration_seconds=60) == 200
    await db_session.refresh(first)
    assert (first.video_key, first.duration_seconds) == (key, 60)

    course.status = "published"
    await db_session.commit()
    assert (await client.post(url, json=_ticket(), headers=author)).status_code == 409
    assert await confirm(first, key, duration_seconds=60) == 409


@pytest.mark.asyncio
async def test_playback_follows_the_entitlement(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course, (lesson, empty, _article) = await _course(db_session)
    lesson.video_key = f"lessons/{lesson.id}/video/abc.mp4"
    await db_session.commit()
    user_id, headers = await _user(client, db_session, "payer@example.com")

    async def manifest(target: Lesson = lesson) -> Any:
        return await client.get(f"/api/v1/lessons/{target.id}/manifest", headers=headers)

    assert (await manifest()).status_code == 404  # draft
    course.status = "published"
    db_session.add(Enrollment(course_id=course.id, user_id=user_id))
    await db_session.commit()
    assert (await manifest()).status_code == 403  # enrolled, unpaid

    await access.grant(db_session, user_id, course.id, kind="course")
    await db_session.commit()
    granted = await manifest()
    assert granted.status_code == 200
    body = granted.json()
    assert lesson.video_key in body["manifest_url"]
    assert "X-Amz-Expires=900" in body["manifest_url"]
    assert body["user_id"] == str(user_id)
    assert body["captions_url"] is None
    assert (await manifest(empty)).status_code == 404  # no video

    assert await access.revoke(db_session, user_id, course.id)
    await db_session.commit()
    assert (await manifest()).status_code == 403
