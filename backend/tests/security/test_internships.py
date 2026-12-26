"""Internship access rules, and that a completion certificate is issued exactly once."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from botocore.exceptions import ClientError
from httpx import AsyncClient
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from content.services import media
from gamification.models import Credential
from platform_core.core.models.user import User
from tests.conftest import register_and_login

API = "/api/v1"


class _Body:
    def read(self) -> bytes:
        return b"%PDF-"


@pytest.fixture
def bucket(monkeypatch: pytest.MonkeyPatch) -> dict[str, dict[str, Any]]:
    objects: dict[str, dict[str, Any]] = {}

    async def fake(method: str, **kwargs: Any) -> Any:
        if method == "get_object":
            return {"Body": _Body()}
        if method == "head_object":
            if kwargs["Key"] not in objects:
                raise ClientError({"Error": {"Code": "404"}}, "HeadObject")
            return objects[kwargs["Key"]]
        return {}

    monkeypatch.setattr(media, "_s3_call", fake)
    return objects


async def _auth(client: AsyncClient, email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {await register_and_login(client, email)}"}


async def _staff(client: AsyncClient, db: AsyncSession) -> dict[str, str]:
    headers = await _auth(client, "staff@example.com")
    await db.execute(update(User).where(User.email == "staff@example.com").values(role="author"))
    await db.commit()
    return headers


def _program(**changes: Any) -> dict[str, Any]:
    today = datetime.now(UTC).date()
    return {
        "title": "Winter cohort",
        "role": "Backend intern",
        "starts_on": str(today),
        "ends_on": str(today + timedelta(days=60)),
        "seats": 1,
        "status": "open",
        "rubric": [{"name": "Quality", "max": 10}],
        "min_checkins": 1,
    } | changes


async def _apply(
    client: AsyncClient, bucket: dict[str, dict[str, Any]], program: str, who: dict[str, str]
) -> str:
    ticket = await client.post(
        f"{API}/internships/{program}/resume-upload",
        headers=who,
        json={"content_type": "application/pdf", "size_bytes": 100},
    )
    assert ticket.status_code == 200, ticket.text
    key = ticket.json()["key"]
    bucket[key] = {"ContentType": "application/pdf", "ContentLength": 100}
    applied = await client.post(
        f"{API}/internships/{program}/apply", headers=who, json={"resume_key": key}
    )
    assert applied.status_code == 201, applied.text
    return str(applied.json()["id"])


async def test_access_rules_and_one_certificate(
    client: AsyncClient, db_session: AsyncSession, bucket: dict[str, dict[str, Any]]
) -> None:
    staff = await _staff(client, db_session)
    intern = await _auth(client, "intern@example.com")
    other = await _auth(client, "other@example.com")
    admin = f"{API}/admin/internships"
    program = (await client.post(admin, headers=staff, json=_program())).json()["id"]

    mine = await _apply(client, bucket, program, intern)
    theirs = await _apply(client, bucket, program, other)

    # Uploads are limited in type and size; links are http(s) only.
    for body in (
        {"content_type": "image/png", "size_bytes": 10},
        {"content_type": "application/pdf", "size_bytes": 6 * 1024**2},
    ):
        url = f"{API}/internships/{program}/resume-upload"
        assert (await client.post(url, headers=intern, json=body)).status_code == 422
    bad = await client.post(
        f"{API}/internships/{program}/apply",
        headers=intern,
        json={"resume_key": "x", "links": ["javascript:alert(1)"]},
    )
    assert bad.status_code == 422

    # Staff routes refuse learners; an applicant reaches only their own application and résumé.
    for path in ("", f"/{program}/applications", f"/applications/{mine}/resume", "/review"):
        assert (await client.get(admin + path, headers=intern)).status_code == 403, path
    for path in ("resume", "accept"):
        method = "GET" if path == "resume" else "POST"
        url = f"{API}/me/internship-applications/{mine}/{path}"
        assert (await client.request(method, url, headers=other)).status_code == 404

    await client.patch(f"{admin}/applications/{mine}", headers=staff, json={"rating": 5})
    await client.post(
        f"{admin}/applications/{mine}/notes", headers=staff, json={"body": "secret-note"}
    )
    seen = (await client.get(f"{API}/me/internship-applications", headers=intern)).text
    assert "secret-note" not in seen and "rating" not in seen
    assert theirs not in seen

    # Offer, accept, and the single seat.
    for application in (mine, theirs):
        await client.patch(
            f"{admin}/applications/{application}", headers=staff, json={"stage": "offer"}
        )
    accept = f"{API}/me/internship-applications/{mine}/accept"
    assert (await client.post(accept, headers=intern)).status_code == 200
    full = await client.post(
        f"{API}/me/internship-applications/{theirs}/accept", headers=other
    )
    assert full.status_code == 409
    roles = dict(
        (await db_session.execute(select(User.email, User.role))).tuples().all()
    )
    assert roles["intern@example.com"] == "intern" and roles["other@example.com"] == "student"

    template = await client.post(
        f"{admin}/{program}/tasks", headers=staff, json={"title": "Ship it"}
    )
    assigned = await client.post(
        f"{admin}/{program}/assignments",
        headers=staff,
        json={"template_ids": [template.json()["id"]], "cohort": True},
    )
    assert assigned.json() == {"assigned": 1, "skipped": 0}

    workspace = f"{API}/me/internships/{program}"
    task = (await client.get(workspace, headers=intern)).json()["tasks"][0]["id"]
    for path in ("", f"/tasks/{task}", "/resources", "/checkins", "/evaluations", "/completion"):
        assert (await client.get(workspace + path, headers=other)).status_code == 404, path

    submitted = await client.post(
        f"{workspace}/tasks/{task}/submissions",
        headers=intern,
        json={"kind": "repo", "url": "https://example.com/repo"},
    )
    assert submitted.status_code == 201, submitted.text
    submission = submitted.json()["submissions"][0]["id"]
    reviewed = await client.post(
        f"{admin}/submissions/{submission}/review",
        headers=staff,
        json={"decision": "approved"},
    )
    assert reviewed.status_code == 200, reviewed.text
    checkin = await client.post(
        f"{workspace}/checkins", headers=intern, json={"done": "a", "next": "b"}
    )
    assert checkin.status_code == 201
    pending = (await client.get(f"{workspace}/completion", headers=intern)).json()
    assert pending["certificate"] is None

    final = f"{admin}/interns/{mine}/evaluations/final"
    scores = {"scores": [{"name": "Quality", "score": 9}]}
    assert (await client.put(final, headers=staff, json=scores)).status_code == 200
    assert (await client.put(final, headers=staff, json=scores)).status_code == 200
    first = (await client.get(f"{workspace}/completion", headers=intern)).json()
    second = (await client.get(f"{workspace}/completion", headers=intern)).json()
    assert first["certificate"] == second["certificate"] is not None
    count = await db_session.scalar(
        select(func.count())
        .select_from(Credential)
        .where(Credential.credential_type == "internship")
    )
    assert count == 1
    verified = await client.get(f"{API}/verify/{first['certificate']['credential_id']}")
    assert verified.status_code == 200 and verified.json()["status"] == "verified"
    # Listed with the intern's certificates, but not tied to a course.
    [listed] = (await client.get(f"{API}/me/certificates", headers=intern)).json()
    assert listed["credential_id"] == first["certificate"]["credential_id"]
    assert listed["course_id"] is None


async def test_resources_are_scoped(client: AsyncClient, db_session: AsyncSession) -> None:
    staff = await _staff(client, db_session)
    admin = f"{API}/admin/internships"
    program = (await client.post(admin, headers=staff, json=_program())).json()["id"]
    unknown = uuid.uuid4()
    anonymous = await client.get(f"{API}/internships/{program}")
    assert anonymous.status_code == 200 and "mentor_ids" not in anonymous.json()
    learner = await _auth(client, "learner@example.com")
    url = f"{API}/me/internships/{program}/resources/{unknown}/file"
    assert (await client.get(url, headers=learner)).status_code == 404
