"""Short-answer and code grading: who may grade, what learners see, events fire once."""

import uuid
from typing import Any

import fakeredis
import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from assessments.grading import apply_judge_verdict, matches
from assessments.models import Assessment, Question
from content.models import Course, Enrollment
from judge.models import Problem, Submission
from judge.models import TestCase as HiddenCase
from judge.worker import executor
from platform_core.core.models.user import User
from platform_core.events.models import OutboxEvent
from tests.conftest import register_and_login


def test_short_answer_normalisation() -> None:
    assert matches("  Broken   ACCESS control. ", ["broken access control"])
    assert not matches("C", ["C++"])
    assert not matches("1", ["-1"])
    assert not matches(".", [""])


class _Sandbox:
    async def run(self, **_: Any) -> dict[str, Any]:
        return {"stdout": "hidden-out", "stderr": "", "exit_code": 0, "runtime_ms": 1,
                "memory_kb": 1}


async def _headers(client: AsyncClient, email: str) -> tuple[dict[str, str], uuid.UUID]:
    headers = {"Authorization": f"Bearer {await register_and_login(client, email)}"}
    me = await client.get("/api/v1/auth/me", headers=headers)
    return headers, uuid.UUID(me.json()["id"])


async def _events(session: AsyncSession, attempt_id: str) -> list[OutboxEvent]:
    rows = await session.scalars(
        select(OutboxEvent).where(
            OutboxEvent.idempotency_key == f"assessment.submitted:{attempt_id}"
        )
    )
    return list(rows)


@pytest.mark.asyncio
async def test_code_and_unmatched_short_answer_stay_pending_until_graded(
    client: AsyncClient,
    db_session: AsyncSession,
    redis: fakeredis.FakeAsyncRedis,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(executor, "get_sandbox", _Sandbox)
    learner, learner_id = await _headers(client, "grading-learner@example.com")
    staff, staff_id = await _headers(client, "grading-staff@example.com")
    await db_session.execute(update(User).where(User.id == staff_id).values(role="author"))

    course = Course(
        id=uuid.uuid4(), title="C", category="web_development", level="beginner",
        status="published", instructor_user_id=uuid.uuid4(),
    )
    problem = Problem(
        id=uuid.uuid4(), slug=f"p-{uuid.uuid4().hex[:8]}", title="P", difficulty="easy",
        statement="s",
        test_cases=[HiddenCase(input="secret-in", expected_output="hidden-out", position=1)],
    )
    db_session.add_all([course, problem, Enrollment(course_id=course.id, user_id=learner_id)])
    assessment = Assessment(
        id=uuid.uuid4(), slug=f"g-{uuid.uuid4().hex[:8]}", title="Grading", category="x",
        course_id=course.id, status="published", attempts_allowed=2, passing_percent=50,
    )
    short = Question(
        id=uuid.uuid4(), type="short_answer", difficulty="easy", prompt="Port?",
        accepted_answers=["443"], explanation="Because TLS.", domain="Network", position=0,
    )
    code = Question(
        id=uuid.uuid4(), type="code", difficulty="hard", prompt="Print it.",
        problem_id=problem.id, domain="Code", position=1,
    )
    assessment.questions = [short, code]
    db_session.add(assessment)
    await db_session.commit()

    started = await client.post(
        f"/api/v1/assessments/{assessment.id}/attempts", headers=learner
    )
    attempt_id = started.json()["attempt_id"]
    attempt = f"/api/v1/assessments/attempts/{attempt_id}"
    review = f"/api/v1/admin/assessments/reviews/{attempt_id}/{short.id}"

    # Nothing is explained before submission.
    assert (await client.get(f"{attempt}/result", headers=learner)).status_code == 409
    detail = await client.get(f"/api/v1/assessments/{assessment.id}", headers=learner)
    assert "Because TLS." not in detail.text and "443" not in detail.text

    for body in (
        {"question_id": str(short.id), "text": "four four three"},
        {"question_id": str(code.id), "source_code": "print('hidden-out')"},
    ):
        answered = await client.post(
            f"{attempt}/submit", headers=learner, json={**body, "time_spent_ms": 1}
        )
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is None
    final = await client.post(f"{attempt}/submit-final", headers=learner)
    assert final.json()["status"] == "pending" and not final.json()["passed"]
    assert await _events(db_session, attempt_id) == []

    # Only staff see the queue or grade.
    denied = await client.get("/api/v1/admin/assessments/reviews", headers=learner)
    assert denied.status_code == 403
    assert (
        await client.post(review, headers=learner, json={"correct": True})
    ).status_code == 403
    queue = (await client.get("/api/v1/admin/assessments/reviews", headers=staff)).json()
    # The code answer is the judge's, not staff's.
    assert [r["question_id"] for r in queue if r["attempt_id"] == attempt_id] == [str(short.id)]

    submission = await db_session.scalar(select(Submission))
    assert submission is not None and await redis.xlen("zapsters:judge:queue") == 1
    assert await executor.grade_submission(db_session, str(submission.id)) == "graded"
    assert await _events(db_session, attempt_id) == []  # the short answer is still waiting

    assert (await client.post(review, headers=staff, json={"correct": True})).status_code == 204
    assert (await client.post(review, headers=staff, json={"correct": False})).status_code == 409
    await apply_judge_verdict(db_session, submission)  # redelivery changes nothing
    await db_session.commit()

    events = await _events(db_session, attempt_id)
    assert len(events) == 1
    assert events[0].payload["score_pct"] == 100
    assert "source_code" not in str(events[0].payload)
    result = await client.get(f"{attempt}/result", headers=learner)
    body = result.json()
    assert body["status"] == "submitted" and body["passed"] and body["score"] == 35
    assert {d["domain"] for d in body["domains"]} == {"Network", "Code"}
    assert "Because TLS." in result.text
    assert "secret-in" not in result.text
    other, _ = await _headers(client, "grading-other@example.com")
    assert (await client.get(f"{attempt}/result", headers=other)).status_code == 404


@pytest.mark.asyncio
async def test_authoring_is_staff_only_validated_and_audited(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    learner, _ = await _headers(client, "author-learner@example.com")
    staff, staff_id = await _headers(client, "author-staff@example.com")
    await db_session.execute(update(User).where(User.id == staff_id).values(role="author"))
    course = Course(
        id=uuid.uuid4(), title="C", category="web_development", level="beginner",
        status="published", instructor_user_id=uuid.uuid4(),
    )
    db_session.add(course)
    await db_session.commit()
    body: dict[str, Any] = {
        "title": "New", "category": "x", "course_id": str(course.id), "estimated_minutes": 5,
        "attempts_allowed": 1, "passing_percent": 50, "questions": [],
    }
    url = "/api/v1/admin/assessments"

    assert (await client.post(url, headers=learner, json=body)).status_code == 403
    created = await client.post(url, headers=staff, json=body)
    assert created.status_code == 201 and created.json()["status"] == "draft"
    one = f"{url}/{created.json()['id']}"
    assert (await client.post(f"{one}/publish", headers=staff)).status_code == 422
    body["questions"] = [
        {"type": "code", "difficulty": "easy", "prompt": "p", "problem_id": str(uuid.uuid4())}
    ]
    assert (await client.put(one, headers=staff, json=body)).status_code == 422
    body["questions"] = [
        {"type": "short_answer", "difficulty": "easy", "prompt": "p", "accepted_answers": ["a"]}
    ]
    assert (await client.put(one, headers=staff, json=body)).status_code == 200
    assert (await client.post(f"{one}/publish", headers=staff)).status_code == 200

    from platform_core.core.models.audit_log import AuditLog

    actions = set(await db_session.scalars(select(AuditLog.action)))
    assert {"assessment.create", "assessment.update", "assessment.publish"} <= actions
