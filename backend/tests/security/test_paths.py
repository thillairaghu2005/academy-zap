"""Learning path access rules: staff-only writes, drafts hidden, detail needs login,
starting a path grants no course access."""

import uuid

from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from content.models import Course, Enrollment
from platform_core.core.models.audit_log import AuditLog
from platform_core.core.models.user import User
from tests.conftest import register_and_login


async def _auth(client: AsyncClient, email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {await register_and_login(client, email)}"}


async def test_path_access_rules(client: AsyncClient, db_session: AsyncSession) -> None:
    author = await _auth(client, "author@example.com")
    learner = await _auth(client, "learner@example.com")
    await db_session.execute(
        update(User).where(User.email == "author@example.com").values(role="author")
    )
    course = Course(
        title="Paid course",
        category="Cloud",
        level="beginner",
        status="draft",
        instructor_user_id=uuid.uuid4(),
        price_cents=5000,
        estimated_hours=8,
    )
    db_session.add(course)
    await db_session.commit()
    body = {
        "title": "Cloud path",
        "role": "Cloud engineer",
        "category": "Cloud",
        "difficulty": "Associate",
        "course_ids": [str(course.id)],
    }

    assert (await client.post("/api/v1/admin/paths", json=body)).status_code == 401
    assert (await client.post("/api/v1/admin/paths", headers=learner, json=body)).status_code == 403
    assert (await client.get("/api/v1/admin/paths", headers=learner)).status_code == 403
    created = await client.post("/api/v1/admin/paths", headers=author, json=body)
    assert created.status_code == 201
    path_id = created.json()["id"]
    url = f"/api/v1/paths/{path_id}"

    # A draft is invisible to learners.
    assert (await client.get("/api/v1/paths")).json() == []
    assert (await client.get(url, headers=learner)).status_code == 404
    assert (await client.post(f"{url}/start", headers=learner)).status_code == 404

    publish = f"/api/v1/admin/paths/{path_id}/publish"
    assert (await client.post(publish, headers=learner)).status_code == 403
    # Not while a course in it is unpublished.
    assert (await client.post(publish, headers=author)).status_code == 422
    course.status = "published"
    await db_session.commit()
    assert (await client.post(publish, headers=author)).status_code == 200

    listed = (await client.get("/api/v1/paths")).json()
    assert listed[0]["total_hours"] == 8 and "courses" not in listed[0]
    assert (await client.get(url)).status_code == 401
    started = await client.post(f"{url}/start", headers=learner)
    assert started.status_code == 200 and started.json()["started"] is True
    assert (await client.post(f"{url}/start", headers=learner)).status_code == 200
    enrolled = select(Enrollment).where(Enrollment.course_id == course.id)
    assert (await db_session.scalars(enrolled)).all() == []

    actions = set(await db_session.scalars(select(AuditLog.action)))
    assert {"path.create", "path.publish"} <= actions
