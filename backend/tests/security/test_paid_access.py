"""Paid content: refused until granted, refused again once revoked or expired."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from assessments.models import Assessment
from commerce import access
from content.models import Course, Enrollment
from judge.models import Problem
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from tests.conftest import register_and_login


@pytest.mark.asyncio
async def test_paid_problem_follows_the_entitlement(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    problem = Problem(
        id=uuid.uuid4(),
        slug="paid",
        title="Paid",
        difficulty="easy",
        statement="Secret.",
        published=True,
    )
    db_session.add(problem)
    await db_session.commit()
    token = await register_and_login(client, "payer@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    user = await UserRepository(db_session).get_by_email("payer@example.com")
    assert user is not None
    product = uuid.uuid4()

    async def status() -> int:
        response = await client.get(f"/api/v1/problems/{problem.id}", headers=headers)
        return response.status_code

    assert await status() == 403
    self_grant = await client.post(
        f"/api/v1/admin/users/{user.id}/entitlements",
        json={"product_id": str(product), "kind": "plan"},
        headers=headers,
    )
    assert self_grant.status_code == 403

    await access.grant(db_session, user.id, product, kind="plan")
    await db_session.commit()
    assert await status() == 200

    assert await access.revoke(db_session, user.id, product)
    await db_session.commit()
    assert await status() == 403

    past = datetime.now(UTC) - timedelta(seconds=1)
    await access.grant(db_session, user.id, product, kind="plan", expires_at=past)
    await db_session.commit()
    assert await status() == 403


@pytest.mark.asyncio
async def test_admin_cannot_manage_admins_and_guests_get_no_content(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    db_session.add(
        Problem(
            id=uuid.uuid4(),
            slug="hid",
            title="Hid",
            difficulty="easy",
            statement="Secret.",
            published=True,
        )
    )
    admin_token = await register_and_login(client, "plain-admin@example.com")
    await register_and_login(client, "boss@example.com")
    users = UserRepository(db_session)
    admin = await users.get_by_email("plain-admin@example.com")
    boss = await users.get_by_email("boss@example.com")
    assert admin is not None and boss is not None
    admin.role, boss.role = Role.ADMIN, Role.SUPER_ADMIN
    await db_session.commit()
    headers = {"Authorization": f"Bearer {admin_token}"}

    for user_id, body in (
        (boss.id, {"is_active": False}),
        (admin.id, {"role": "super_admin"}),
    ):
        response = await client.patch(
            f"/api/v1/admin/users/{user_id}", json=body, headers=headers
        )
        assert response.status_code == 403

    listed = await client.get("/api/v1/problems")
    assert listed.status_code == 200
    assert all(item["statement"] == "" for item in listed.json())
    assert (await client.get(f"/api/v1/courses/{uuid.uuid4()}")).status_code == 401


@pytest.mark.asyncio
async def test_assessment_list_hides_questions_without_paid_access(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    course = Course(
        id=uuid.uuid4(),
        title="Paid course",
        category="c",
        level="beginner",
        price_cents=100,
        status="published",
        instructor_user_id=uuid.uuid4(),
    )
    assessment = Assessment(
        id=uuid.uuid4(),
        course_id=course.id,
        slug="paid-quiz",
        title="Quiz",
        category="c",
        status="published",
    )
    db_session.add_all([course, assessment])
    token = await register_and_login(client, "refunded@example.com")
    user = await UserRepository(db_session).get_by_email("refunded@example.com")
    assert user is not None
    db_session.add(Enrollment(course_id=course.id, user_id=user.id))
    await db_session.commit()

    async def listed() -> int:
        response = await client.get(
            "/api/v1/assessments", headers={"Authorization": f"Bearer {token}"}
        )
        return len(response.json())

    assert await listed() == 0
    await access.grant(db_session, user.id, course.id, kind="course")
    await db_session.commit()
    assert await listed() == 1
