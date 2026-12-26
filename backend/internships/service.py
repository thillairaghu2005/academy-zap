"""Internship rules and read models, shared by the learner and staff routes.

Staff ratings, notes and group names live only on `StaffApplication` / `InternRow`; nothing here
puts them on a learner model. Same rules as `lib/fixtures/services/engines/internships.ts`.
"""

import re
import uuid
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from content import read_api as content
from content.services import media
from gamification.projections.badges import issue_internship_certificate
from gamification.repositories.badges import CredentialRepository
from internships.models import (
    Application,
    Checkin,
    Evaluation,
    Program,
    Resource,
    Submission,
    Task,
    Template,
)
from judge import read_api as judge
from platform_core.contracts import internships as c
from platform_core.contracts.content import UploadTicket
from platform_core.core.exceptions import ResourceNotFound, UnprocessableEntity
from platform_core.core.models.user import User
from platform_core.core.repositories.user import UserRepository

MAX_RESUME_BYTES = 5 * 1024**2
MAX_WORK_BYTES = 20 * 1024**2
RESUME_TYPES = {"application/pdf": "pdf"}
WORK_TYPES = {
    "application/pdf": "pdf",
    "application/zip": "zip",
    "image/png": "png",
    "image/jpeg": "jpg",
    "text/plain": "txt",
}
# At risk: this many overdue tasks, or no check-in for this long.
AT_RISK_OVERDUE = 2
AT_RISK_SILENT_DAYS = 10


def today() -> date:
    return datetime.now(UTC).date()


def program_week(program: Program) -> int:
    """1 in the first week (and before the program starts)."""
    return max(0, (today() - program.starts_on).days) // 7 + 1


async def users(session: AsyncSession, ids: set[uuid.UUID]) -> dict[uuid.UUID, User]:
    return {u.id: u for u in await UserRepository(session).get_by_ids(ids)}


async def get_or_404[T](session: AsyncSession, model: type[T], key: Any, what: str) -> T:
    row = await session.get(model, key)
    if row is None:
        raise ResourceNotFound(f"{what} not found.")
    return row


async def placement(
    session: AsyncSession, program_id: uuid.UUID, user_id: uuid.UUID
) -> tuple[Program, Application]:
    """The caller's internship in this program. 404 unless they accepted an offer for it."""
    application = await session.scalar(
        select(Application).where(
            Application.program_id == program_id,
            Application.user_id == user_id,
            Application.stage == "accepted",
        )
    )
    if application is None:
        raise ResourceNotFound("Internship not found.")
    return await get_or_404(session, Program, program_id, "Internship"), application


# --- Files --------------------------------------------------------------------------------------


async def upload_ticket(
    prefix: str, data: c.FileRequest, types: dict[str, str], max_bytes: int
) -> UploadTicket:
    extension = types.get(data.content_type)
    if extension is None:
        raise UnprocessableEntity(f"The file must be one of: {', '.join(types.values())}.")
    if data.size_bytes > max_bytes:
        raise UnprocessableEntity(f"The file is larger than {max_bytes // 1024**2} MB.")
    return await media.presign_post(
        f"{prefix}{uuid.uuid4().hex}.{extension}", data.content_type, max_bytes
    )


async def check_upload(key: str, prefix: str, types: dict[str, str], max_bytes: int) -> None:
    """The key has the shape `upload_ticket` issues under this prefix, and the file is there."""
    extensions = "|".join(types.values())
    if not re.fullmatch(rf"{re.escape(prefix)}[0-9a-f]{{32}}\.({extensions})", key):
        raise UnprocessableEntity("That file was not uploaded for this.")
    head = await media.head_upload(key)
    if head is None:
        raise UnprocessableEntity("The file has not been uploaded.")
    if head["ContentType"] not in types or not 0 < head["ContentLength"] <= max_bytes:
        raise UnprocessableEntity("The uploaded file has the wrong type or size.")


async def download(key: str | None, filename: str) -> c.DownloadLink:
    if key is None:
        raise ResourceNotFound("File not found.")
    return c.DownloadLink(url=await media.private_download_url(key, filename))


# --- Programs and applications ------------------------------------------------------------------


async def intern_count(session: AsyncSession, program_id: uuid.UUID) -> int:
    return (
        await session.scalar(
            select(func.count())
            .select_from(Application)
            .where(Application.program_id == program_id, Application.stage == "accepted")
        )
        or 0
    )


async def program_read(session: AsyncSession, program: Program) -> c.Program:
    applicants = await session.scalar(
        select(func.count())
        .select_from(Application)
        .where(Application.program_id == program.id)
    )
    return c.Program(
        **{name: getattr(program, name) for name in c.ProgramInput.model_fields},
        id=program.id,
        applicant_count=applicants or 0,
        intern_count=await intern_count(session, program.id),
    )


def accepting(program: Program) -> bool:
    return program.status == "open" and (program.apply_by is None or program.apply_by >= today())


async def public_program(session: AsyncSession, program: Program) -> c.PublicProgram:
    courses = [
        c.CourseRef(id=course.id, title=course.title)
        for course_id in program.course_ids
        if (course := await content.get_published_course(session, course_id)) is not None
    ]
    problem = (
        await judge.get_published_problem(session, program.screening_problem_id)
        if program.screening_problem_id
        else None
    )
    shared = set(c.PublicProgram.model_fields) - {"seats_left", "courses", "screening", "accepting"}
    return c.PublicProgram(
        **{name: getattr(program, name) for name in shared},
        seats_left=max(0, program.seats - await intern_count(session, program.id)),
        courses=courses,
        screening=c.Screening(
            problem_id=problem.id, title=problem.title, brief=program.screening_brief
        )
        if problem
        else None,
        accepting=accepting(program),
    )


async def _mine(
    session: AsyncSession, applications: Sequence[Application]
) -> list[dict[str, Any]]:
    """The fields an applicant may see about each application."""
    program_ids = {a.program_id for a in applications}
    programs = {
        p.id: p
        for p in await session.scalars(select(Program).where(Program.id.in_(program_ids)))
    }
    scores = await judge.attempts(
        session,
        {p.screening_problem_id for p in programs.values() if p.screening_problem_id},
        {a.user_id for a in applications},
    )
    shared = ("id", "program_id", "stage", "links", "note", "next_step", "next_step_at")
    rows = []
    for a in applications:
        program = programs[a.program_id]
        problem = program.screening_problem_id
        score = scores.get((problem, a.user_id)) if problem else None
        rows.append(
            {
                **{name: getattr(a, name) for name in shared},
                "program_title": program.title,
                "role": program.role,
                "starts_on": program.starts_on,
                "screening_problem_id": problem,
                "screening_score": score[0] if score else None,
                "applied_at": a.applied_at,
                "updated_at": a.updated_at,
            }
        )
    return rows


async def my_applications(
    session: AsyncSession, applications: Sequence[Application]
) -> list[c.MyApplication]:
    return [c.MyApplication(**row) for row in await _mine(session, applications)]


async def staff_applications(
    session: AsyncSession, applications: Sequence[Application]
) -> list[c.StaffApplication]:
    people = await users(session, {a.user_id for a in applications})
    return [
        c.StaffApplication(
            **row,
            applicant=applicant(people, a.user_id),
            rating=a.rating,
            group=a.group,
            notes=[c.StaffNoteEntry(**n) for n in a.notes],
        )
        for a, row in zip(applications, await _mine(session, applications), strict=True)
    ]


def applicant(people: dict[uuid.UUID, User], user_id: uuid.UUID) -> c.Applicant:
    user = people.get(user_id)
    return c.Applicant(
        id=user_id,
        display_name=user.display_name if user else "Deleted user",
        email=user.email if user else "",
    )


# --- Tasks --------------------------------------------------------------------------------------


async def task_rows(
    session: AsyncSession, application_id: uuid.UUID
) -> list[tuple[Task, Template]]:
    rows = await session.execute(
        select(Task, Template)
        .join(Template, Template.id == Task.template_id)
        .where(Task.application_id == application_id)
        .order_by(Task.due_on, Template.week, Template.title)
    )
    return [(task, template) for task, template in rows]


async def _submissions(
    session: AsyncSession, task_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[Submission]]:
    """Newest first."""
    found: dict[uuid.UUID, list[Submission]] = {task_id: [] for task_id in task_ids}
    for row in await session.scalars(
        select(Submission)
        .where(Submission.task_id.in_(task_ids))
        .order_by(Submission.created_at.desc())
    ):
        found[row.task_id].append(row)
    return found


def _overdue(task: Task) -> bool:
    return task.due_on < today() and task.status not in ("done", "in_review")


def _task(task: Task, template: Template, history: list[Submission]) -> c.Task:
    return c.Task(
        id=task.id,
        title=template.title,
        priority=template.priority,
        week=template.week,
        milestone=template.milestone,
        due_on=task.due_on,
        required=template.required,
        status=task.status,
        overdue=_overdue(task),
        changes_requested=task.status != "done"
        and bool(history)
        and history[0].decision == "changes_requested",
    )


async def tasks(session: AsyncSession, application_id: uuid.UUID) -> list[c.Task]:
    rows = await task_rows(session, application_id)
    history = await _submissions(session, [t.id for t, _ in rows])
    return [_task(t, template, history[t.id]) for t, template in rows]


async def task_details(
    session: AsyncSession, application: Application, rows: list[tuple[Task, Template]]
) -> list[c.TaskDetail]:
    history = await _submissions(session, [t.id for t, _ in rows])
    reviewers = await users(
        session, {s.reviewer_id for h in history.values() for s in h if s.reviewer_id}
    )
    checks = await judge.attempts(
        session,
        {template.problem_id for _, template in rows if template.problem_id},
        {application.user_id},
    )
    details = []
    for task, template in rows:
        check = None
        if template.problem_id:
            best = checks.get((template.problem_id, application.user_id))
            check = c.AutoCheck(
                passed=bool(best and best[1]), best_score=best[0] if best else None
            )
        details.append(
            c.TaskDetail(
                **_task(task, template, history[task.id]).model_dump(),
                brief=template.brief,
                acceptance=template.acceptance,
                rubric=[c.Criterion(**r) for r in template.rubric],
                links=[c.Link(**link) for link in template.links],
                problem_id=template.problem_id,
                auto_check=check,
                submissions=[
                    c.Submission(
                        id=s.id,
                        kind=s.kind,
                        url=s.url,
                        text=s.text,
                        file_name=s.file_name,
                        decision=s.decision,
                        feedback=s.feedback,
                        scores=[c.Score(**score) for score in s.scores],
                        reviewer_name=reviewers[s.reviewer_id].display_name
                        if s.reviewer_id in reviewers
                        else None,
                        created_at=s.created_at,
                        reviewed_at=s.reviewed_at,
                    )
                    for s in history[task.id]
                ],
            )
        )
    return details


# --- Resources, check-ins, evaluations ----------------------------------------------------------


def resource(row: Resource) -> c.Resource:
    return c.Resource(**{name: getattr(row, name) for name in c.Resource.model_fields})


async def visible_resources(
    session: AsyncSession, program: Program, application: Application
) -> list[Resource]:
    """What this intern may see: published, released, and shared with them. Pinned first."""
    rows = await session.scalars(
        select(Resource)
        .where(Resource.program_id == program.id, Resource.published)
        .order_by(Resource.pinned.desc(), Resource.week.desc(), Resource.created_at.desc())
    )
    week = program_week(program)
    return [
        r
        for r in rows
        if (r.visible_from_week is None or r.visible_from_week <= week)
        and r.application_id in (None, application.id)
        and r.group in ("", application.group)
    ]


async def checkins(session: AsyncSession, application_id: uuid.UUID) -> list[c.Checkin]:
    rows = await session.scalars(
        select(Checkin)
        .where(Checkin.application_id == application_id)
        .order_by(Checkin.week.desc())
    )
    return [checkin(row) for row in rows]


def checkin(row: Checkin) -> c.Checkin:
    return c.Checkin(**{name: getattr(row, name) for name in c.Checkin.model_fields})


def score_pct(scores: list[dict[str, Any]]) -> float:
    total = sum(s["max"] for s in scores)
    return round(sum(s["score"] for s in scores) * 100 / total, 1) if total else 0.0


def rubric_scores(
    scores: list[c.Score], rubric: list[dict[str, Any]], *, complete: bool
) -> list[dict[str, Any]]:
    """Scores checked against a rubric, with each criterion's maximum recorded."""
    limits = {r["name"]: r["max"] for r in rubric}
    given = {s.name: s.score for s in scores}
    if len(given) != len(scores) or any(
        name not in limits or value > limits[name] for name, value in given.items()
    ):
        raise UnprocessableEntity("Those scores do not match the rubric.")
    if complete and given.keys() != limits.keys():
        raise UnprocessableEntity("Score every criterion of the rubric.")
    return [{"name": n, "score": v, "max": limits[n]} for n, v in given.items()]


async def evaluations(
    session: AsyncSession, program: Program, application_id: uuid.UUID
) -> c.Evaluations:
    rows = list(
        await session.scalars(
            select(Evaluation)
            .where(Evaluation.application_id == application_id)
            .order_by(Evaluation.updated_at)
        )
    )
    authors = await users(session, {r.author_id for r in rows})
    return c.Evaluations(
        rubric=[c.Criterion(**r) for r in program.rubric],
        items=[
            c.Evaluation(
                kind=r.kind,
                scores=[c.CriterionScore(**s) for s in r.scores],
                comment=r.comment,
                score_pct=score_pct(r.scores),
                author_name=authors[r.author_id].display_name
                if r.author_id in authors
                else "Deleted user",
                updated_at=r.updated_at,
            )
            for r in rows
        ],
    )


async def final_score(session: AsyncSession, application_id: uuid.UUID) -> float | None:
    final = await session.get(Evaluation, (application_id, "final"))
    return score_pct(final.scores) if final else None


# --- Progress and completion --------------------------------------------------------------------


async def progress(session: AsyncSession, program: Program, application: Application) -> c.Progress:
    rows = await task_rows(session, application.id)
    count, last = (
        await session.execute(
            select(func.count(), func.max(Checkin.created_at)).where(
                Checkin.application_id == application.id
            )
        )
    ).one()
    done = sum(t.status == "done" for t, _ in rows)
    overdue = sum(_overdue(t) for t, _ in rows)
    accepted = (application.accepted_at or application.applied_at).date()
    heard_from = max(program.starts_on, last.date() if last else accepted)
    silent = today() <= program.ends_on and today() - heard_from > timedelta(AT_RISK_SILENT_DAYS)
    return c.Progress(
        tasks_total=len(rows),
        tasks_done=done,
        percent=round(done * 100 / len(rows)) if rows else 0,
        overdue=overdue,
        checkins=count,
        last_checkin_at=last,
        at_risk=application.certificate_id is None and (overdue >= AT_RISK_OVERDUE or silent),
    )


async def _requirements(
    session: AsyncSession, program: Program, application: Application
) -> list[c.Requirement]:
    required = [t for t, template in await task_rows(session, application.id) if template.required]
    approved = sum(t.status == "done" for t in required)
    sent = (
        await session.scalar(
            select(func.count())
            .select_from(Checkin)
            .where(Checkin.application_id == application.id)
        )
        or 0
    )
    score = await final_score(session, application.id)
    finished = [
        await content.is_course_completed(session, course_id, application.user_id)
        for course_id in program.course_ids
    ]
    rows = [
        c.Requirement(
            key="tasks",
            label="Required tasks approved",
            met=bool(required) and approved == len(required),
            detail=f"{approved} of {len(required)}",
        ),
        c.Requirement(
            key="checkins",
            label="Weekly check-ins",
            met=sent >= program.min_checkins,
            detail=f"{sent} of {program.min_checkins}",
        ),
        c.Requirement(
            key="final",
            label="Final evaluation score",
            met=score is not None and score >= program.min_final_score,
            detail="Not evaluated yet"
            if score is None
            else f"{score:g}% (needs {program.min_final_score}%)",
        ),
    ]
    if program.course_ids:
        rows.append(
            c.Requirement(
                key="courses",
                label="Required courses finished",
                met=all(finished),
                detail=f"{sum(finished)} of {len(finished)}",
            )
        )
    return rows


async def completion(
    session: AsyncSession, program: Program, application: Application
) -> c.Completion:
    """Also issues the certificate the first time every rule is met. Commits when it does.

    Called after staff and intern writes and on every read, so finishing a course counts too.
    """
    requirements = await _requirements(session, program, application)
    if application.certificate_id is None and all(r.met for r in requirements):
        # The row lock makes "once" hold under concurrent requests.
        await session.refresh(application, with_for_update=True)
        if application.certificate_id is None:
            credential = await issue_internship_certificate(
                session,
                user_id=application.user_id,
                source_id=application.id,
                program_id=program.id,
                name=f"Internship completion: {program.title}"[:200],
            )
            application.certificate_id = credential.public_id
        await session.commit()
    certificate = None
    if application.certificate_id:
        found = await CredentialRepository(session).get_by_public_id(application.certificate_id)
        if found:
            certificate = c.Certificate(
                credential_id=found.public_id, issued_at=found.issued_at, status=found.status
            )
    people = await users(session, {application.user_id})
    return c.Completion(
        complete=certificate is not None,
        requirements=requirements,
        certificate=certificate,
        intern_name=applicant(people, application.user_id).display_name,
        program_title=program.title,
        role=program.role,
        starts_on=program.starts_on,
        ends_on=program.ends_on,
        final_score=await final_score(session, application.id),
    )


async def intern_rows(
    session: AsyncSession, program: Program, applications: Sequence[Application]
) -> list[c.InternRow]:
    # ponytail: several queries per intern; batch them when a cohort passes a few hundred.
    people = await users(session, {a.user_id for a in applications})
    rows = []
    for a in applications:
        await completion(session, program, a)
        rows.append(
            c.InternRow(
                application_id=a.id,
                intern=applicant(people, a.user_id),
                group=a.group,
                progress=await progress(session, program, a),
                final_score=await final_score(session, a.id),
                certificate_id=a.certificate_id,
            )
        )
    return rows
