"""Integration tier: the "real (trivial)" content routes — a plain SELECT off tables that exist
(content/routes/course.py), as opposed to the 501-stub enroll/progress/manifest routes.
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from content.models import Course, Enrollment, Lesson, Module
from tests.conftest import register_and_login


@pytest.mark.asyncio
async def test_list_courses_returns_only_published_courses(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    published = Course(
        id=uuid.uuid4(),
        title="Intro to Zapsters",
        category="web_development",
        level="beginner",
        instructor_user_id=uuid.uuid4(),
        status="published",
    )
    draft = Course(
        id=uuid.uuid4(),
        title="Unfinished Draft",
        category="web_development",
        level="beginner",
        instructor_user_id=uuid.uuid4(),
        status="draft",
    )
    db_session.add_all([published, draft])
    await db_session.commit()

    response = await client.get("/api/v1/courses")

    assert response.status_code == 200
    body = response.json()
    titles = [item["title"] for item in body["items"]]
    assert "Intro to Zapsters" in titles
    assert "Unfinished Draft" not in titles


@pytest.mark.asyncio
async def test_get_course_returns_syllabus(client: AsyncClient, db_session: AsyncSession) -> None:
    course_id = uuid.uuid4()
    module_id = uuid.uuid4()
    course = Course(
        id=course_id,
        title="Structured Course",
        category="cyber_security",
        level="intermediate",
        instructor_user_id=uuid.uuid4(),
        status="published",
    )
    module = Module(id=module_id, course_id=course_id, title="Module 1", position=0)
    lesson = Lesson(
        id=uuid.uuid4(),
        module_id=module_id,
        title="Lesson 1",
        kind="video",
        duration_seconds=600,
        position=0,
        is_preview=True,
    )
    db_session.add_all([course, module, lesson])
    await db_session.commit()

    token = await register_and_login(client, "cd0@example.com")
    client.headers["Authorization"] = f"Bearer {token}"
    response = await client.get(f"/api/v1/courses/{course_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["syllabus"][0]["lessons"][0]["title"] == "Lesson 1"


@pytest.mark.asyncio
async def test_get_course_404s_for_an_unknown_id(client: AsyncClient) -> None:
    token = await register_and_login(client, "cd1@example.com")
    client.headers["Authorization"] = f"Bearer {token}"
    response = await client.get(f"/api/v1/courses/{uuid.uuid4()}")
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_course_does_not_expose_a_draft(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    draft = Course(
        id=uuid.uuid4(),
        title="Private Draft",
        category="web_development",
        level="beginner",
        instructor_user_id=uuid.uuid4(),
        status="draft",
    )
    db_session.add(draft)
    await db_session.commit()

    token = await register_and_login(client, "cd2@example.com")
    client.headers["Authorization"] = f"Bearer {token}"
    response = await client.get(f"/api/v1/courses/{draft.id}")

    assert response.status_code == 404


async def _catalog(db_session: AsyncSession) -> None:
    """Three published courses and a draft that matches every filter."""

    def course(title: str, age_days: int, **fields: object) -> Course:
        values: dict[str, object] = {
            "category": "web_development",
            "level": "beginner",
            "status": "published",
            "instructor_user_id": uuid.uuid4(),
            "created_at": datetime.now(UTC) - timedelta(days=age_days),
        }
        return Course(id=uuid.uuid4(), title=title, **(values | fields))

    matches_all: dict[str, object] = {
        "subtitle": "100% hands_on",
        "category": "cyber_security",
        "level": "advanced",
        "price_cents": 500,
        "format": "lab",
        "career_track": "cloud",
        "is_project_based": True,
        "certificate_included": True,
    }
    # `plain` leaves format and career_track NULL, which the card shows as video / web.
    plain = course("Plain", 1, estimated_hours=5)
    rich = course("Rich", 2, estimated_hours=9, **matches_all)
    short = course("Short", 3, estimated_hours=1)
    draft = course("Hidden", 0, **(matches_all | {"status": "draft"}))
    db_session.add_all([plain, rich, short, draft])
    await db_session.flush()
    db_session.add_all(
        [Enrollment(course_id=short.id, user_id=uuid.uuid4()) for _ in range(2)]
        + [Enrollment(course_id=rich.id, user_id=uuid.uuid4())]
    )
    await db_session.commit()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("query", "titles"),
    [
        ({}, ["Plain", "Rich", "Short"]),
        ({"q": "ric"}, ["Rich"]),
        ({"q": "HANDS_ON"}, ["Rich"]),
        ({"q": "cyber_sec"}, ["Rich"]),
        ({"q": "%"}, ["Rich"]),
        ({"q": "_"}, ["Plain", "Rich", "Short"]),  # literal: all three have web_ or hands_on
        ({"q": "P_ain"}, []),
        ({"category": "cyber_security"}, ["Rich"]),
        ({"level": "advanced"}, ["Rich"]),
        ({"price": "free"}, ["Plain", "Short"]),
        ({"price": "paid"}, ["Rich"]),
        ({"format": "lab"}, ["Rich"]),
        ({"format": "video"}, ["Plain", "Short"]),
        ({"career_track": "cloud"}, ["Rich"]),
        ({"career_track": "web_development"}, ["Plain", "Short"]),
        ({"project_based": "true"}, ["Rich"]),
        ({"certificate": "true"}, ["Rich"]),
        ({"sort": "popular"}, ["Short", "Rich", "Plain"]),
        ({"sort": "shortest"}, ["Short", "Plain", "Rich"]),
        ({"sort": "recommended"}, ["Plain", "Rich", "Short"]),
    ],
)
async def test_list_courses_filters_and_sorts(
    client: AsyncClient, db_session: AsyncSession, query: dict[str, str], titles: list[str]
) -> None:
    await _catalog(db_session)

    body = (await client.get("/api/v1/courses", params=query)).json()

    assert [item["title"] for item in body["items"]] == titles
    assert body["total"] == len(titles)


@pytest.mark.asyncio
async def test_list_courses_counts_enrollments_and_rejects_bad_params(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await _catalog(db_session)

    page = (await client.get("/api/v1/courses", params={"sort": "popular", "limit": 1})).json()

    assert (page["total"], page["items"][0]["enrolled_count"]) == (3, 2)
    for bad in ({"level": "expert"}, {"price": "cheap"}, {"q": "a" * 201}, {"q": "\x00"}):
        assert (await client.get("/api/v1/courses", params=bad)).status_code == 422, bad
