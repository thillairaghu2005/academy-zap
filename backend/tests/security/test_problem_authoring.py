"""Problem authoring access: learners can't author, drafts don't exist for them, and hidden
cases never leave the studio routes (not even echoed back through a program's output)."""

import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from judge.models import Submission
from platform_core.core.rbac import Role
from tests.security.test_authoring import _user

STUDIO = "/api/v1/studio/problems"
SECRET = "hidden-9f3a"
PROBLEM = {
    "title": "Echo",
    "difficulty": "easy",
    "estimated_minutes": 5,
    "topics": [],
    "is_free": True,
    "statement": "Print the input.",
    "constraints": [],
    "starter_code": "",
    "time_limit_ms": 1000,
    "memory_limit_kb": 65536,
    "sample_cases": [{"input": "a", "output": "a"}],
    "hidden_cases": [{"input": SECRET, "expected_output": SECRET}],
}


@pytest.mark.asyncio
@pytest.mark.parametrize("role", [Role.STUDENT, Role.INTERN])
async def test_learners_cannot_author(
    client: AsyncClient, db_session: AsyncSession, role: Role
) -> None:
    _, headers = await _user(client, db_session, role)
    url = f"{STUDIO}/{uuid.uuid4()}"
    for method, path, body in (
        ("GET", STUDIO, None),
        ("POST", STUDIO, PROBLEM),
        ("GET", url, None),
        ("PUT", url, PROBLEM),
        ("POST", f"{url}/publish", None),
        ("POST", f"{url}/unpublish", None),
    ):
        response = await client.request(method, path, json=body, headers=headers)
        assert response.status_code == 403, (method, path)


@pytest.mark.asyncio
async def test_drafts_are_invisible_and_hidden_cases_stay_in_the_studio(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, author = await _user(client, db_session, Role.AUTHOR)
    learner_id, learner = await _user(client, db_session, Role.STUDENT)
    created = await client.post(STUDIO, json=PROBLEM, headers=author)
    assert created.status_code == 201, created.text
    problem_id = created.json()["id"]
    submission = {
        "problem_id": problem_id,
        "user_id": str(learner_id),
        "language": "python",
        "source_code": "print(input())",
    }

    async def submit() -> int:
        response = await client.post("/api/v1/judge/submit", json=submission, headers=learner)
        return response.status_code

    assert (await client.get("/api/v1/problems")).json() == []
    draft = await client.get(f"/api/v1/problems/{problem_id}", headers=learner)
    assert draft.status_code == 404
    assert await submit() == 404

    assert (await client.post(f"{STUDIO}/{problem_id}/publish", headers=author)).status_code == 200
    detail = await client.get(f"/api/v1/problems/{problem_id}", headers=learner)
    assert detail.status_code == 200
    assert SECRET not in detail.text + (await client.get("/api/v1/problems")).text
    assert await submit() == 202
    # The worker uses another connection, so the row must be committed, not just flushed.
    await db_session.rollback()
    assert await db_session.scalar(select(func.count()).select_from(Submission)) == 1

    # A program that printed a hidden input: its output must not come back.
    row = Submission(
        problem_id=uuid.UUID(problem_id),
        user_id=learner_id,
        language="python",
        source_code="print(input())",
        status="graded",
        verdict="accepted",
        stdout=SECRET,
        stderr=SECRET,
    )
    db_session.add(row)
    await db_session.commit()
    for url in (
        f"/api/v1/judge/submissions/{row.id}",
        f"/api/v1/judge/submissions?problem_id={problem_id}",
    ):
        response = await client.get(url, headers=learner)
        assert response.status_code == 200
        assert SECRET not in response.text

    # Editing keeps existing submissions; publishing needs a hidden case.
    edited = await client.put(
        f"{STUDIO}/{problem_id}", json={**PROBLEM, "title": "Echo 2"}, headers=author
    )
    assert edited.status_code == 200
    kept = await client.get(f"/api/v1/judge/submissions/{row.id}", headers=learner)
    assert kept.status_code == 200
    emptied = await client.put(
        f"{STUDIO}/{problem_id}", json={**PROBLEM, "hidden_cases": []}, headers=author
    )
    assert emptied.status_code == 422
