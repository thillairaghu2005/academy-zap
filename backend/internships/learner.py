"""Public program listing, the applicant's own applications, and the intern workspace.

Every row is reached through the caller's user id (`service.placement`, or a `user_id` filter), so
someone else's id answers 404.
"""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from content.services import media
from internships import service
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
from platform_core.contracts import internships as c
from platform_core.contracts.content import UploadTicket
from platform_core.core.deps import CurrentUser, DbSession
from platform_core.core.exceptions import ConflictError, ResourceNotFound, UnprocessableEntity
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rbac import Role

router = APIRouter(tags=["internships"])
_write_limit = Depends(CompatibleRateLimiter(times=20, seconds=60))


def _resume_prefix(user_id: uuid.UUID) -> str:
    return f"internships/resumes/{user_id}/"


def _work_prefix(task_id: uuid.UUID) -> str:
    return f"internships/tasks/{task_id}/"


# --- Public -------------------------------------------------------------------------------------


@router.get("/internships", response_model=list[c.PublicProgram])
async def list_open(session: DbSession) -> list[c.PublicProgram]:
    programs = await session.scalars(
        select(Program).where(Program.status == "open").order_by(Program.starts_on, Program.title)
    )
    return [await service.public_program(session, p) for p in programs]


@router.get("/internships/{program_id}", response_model=c.PublicProgram)
async def get_open(program_id: uuid.UUID, session: DbSession) -> c.PublicProgram:
    program = await session.get(Program, program_id)
    if program is None or program.status == "draft":
        raise ResourceNotFound("Internship not found.")
    return await service.public_program(session, program)


# --- Applicant ----------------------------------------------------------------------------------


async def _can_apply(session: DbSession, program_id: uuid.UUID) -> Program:
    program = await session.get(Program, program_id)
    if program is None or not service.accepting(program):
        raise ConflictError("This internship is not taking applications.")
    return program


@router.post(
    "/internships/{program_id}/resume-upload",
    response_model=UploadTicket,
    dependencies=[_write_limit],
)
async def resume_upload(
    program_id: uuid.UUID, body: c.FileRequest, session: DbSession, user: CurrentUser
) -> UploadTicket:
    await _can_apply(session, program_id)
    return await service.upload_ticket(
        _resume_prefix(user.id), body, service.RESUME_TYPES, service.MAX_RESUME_BYTES
    )


@router.post(
    "/internships/{program_id}/apply",
    response_model=c.MyApplication,
    status_code=201,
    dependencies=[_write_limit],
)
async def apply(
    program_id: uuid.UUID, body: c.ApplyInput, session: DbSession, user: CurrentUser
) -> c.MyApplication:
    await _can_apply(session, program_id)
    await service.check_upload(
        body.resume_key,
        _resume_prefix(user.id),
        service.RESUME_TYPES,
        service.MAX_RESUME_BYTES,
    )
    if await media.read_start(body.resume_key, 5) != b"%PDF-":
        raise UnprocessableEntity("The résumé is not a PDF.")
    application = Application(program_id=program_id, user_id=user.id, **body.model_dump())
    session.add(application)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("You have already applied to this internship.") from exc
    return (await service.my_applications(session, [application]))[0]


@router.get("/me/internship-applications", response_model=list[c.MyApplication])
async def my_applications(session: DbSession, user: CurrentUser) -> list[c.MyApplication]:
    rows = await session.scalars(
        select(Application)
        .where(Application.user_id == user.id)
        .order_by(Application.applied_at.desc())
    )
    return await service.my_applications(session, list(rows))


async def _own_application(
    session: DbSession, application_id: uuid.UUID, user_id: uuid.UUID
) -> Application:
    application = await session.get(Application, application_id)
    if application is None or application.user_id != user_id:
        raise ResourceNotFound("Application not found.")
    return application


@router.get(
    "/me/internship-applications/{application_id}/resume", response_model=c.DownloadLink
)
async def my_resume(
    application_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> c.DownloadLink:
    application = await _own_application(session, application_id, user.id)
    return await service.download(application.resume_key, "resume.pdf")


@router.post(
    "/me/internship-applications/{application_id}/accept", response_model=c.MyApplication
)
async def accept_offer(
    application_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> c.MyApplication:
    application = await _own_application(session, application_id, user.id)
    # Locking the program makes the seat count hold while two people accept.
    program = await session.get(
        Program, application.program_id, with_for_update=True, populate_existing=True
    )
    await session.refresh(application)
    if program is None or application.stage != "offer":
        raise ConflictError("There is no offer to accept.")
    if await service.intern_count(session, program.id) >= program.seats:
        raise ConflictError("All seats of this internship are taken.")
    application.stage = "accepted"
    application.accepted_at = application.updated_at = datetime.now(UTC)
    # Staff keep their role; only a student becomes an intern.
    if user.role == Role.STUDENT:
        user.role = Role.INTERN
    await session.commit()
    return (await service.my_applications(session, [application]))[0]


# --- Intern -------------------------------------------------------------------------------------

_ME = "/me/internships"


def _placement(program: Program, application: Application) -> c.Placement:
    return c.Placement(
        program_id=program.id,
        application_id=application.id,
        title=program.title,
        role=program.role,
        starts_on=program.starts_on,
        ends_on=program.ends_on,
    )


@router.get(_ME, response_model=list[c.Placement])
async def my_internships(session: DbSession, user: CurrentUser) -> list[c.Placement]:
    rows = await session.execute(
        select(Program, Application)
        .join(Application, Application.program_id == Program.id)
        .where(Application.user_id == user.id, Application.stage == "accepted")
        .order_by(Program.starts_on.desc())
    )
    return [_placement(p, a) for p, a in rows]


@router.get(_ME + "/{program_id}", response_model=c.Workspace)
async def workspace(program_id: uuid.UUID, session: DbSession, user: CurrentUser) -> c.Workspace:
    program, application = await service.placement(session, program_id, user.id)
    await service.completion(session, program, application)
    mentors = await service.users(session, set(program.mentor_ids))
    return c.Workspace(
        **_placement(program, application).model_dump(),
        weekly_hours=program.weekly_hours,
        milestones=program.milestones,
        week=service.program_week(program),
        mentors=[
            c.Person(id=m.id, display_name=m.display_name)
            for m in mentors.values()
        ],
        progress=await service.progress(session, program, application),
        tasks=await service.tasks(session, application.id),
        announcements=[
            service.resource(r)
            for r in await service.visible_resources(session, program, application)
            if r.kind == "announcement"
        ],
    )


async def _own_task(
    session: DbSession, program_id: uuid.UUID, task_id: uuid.UUID, user_id: uuid.UUID
) -> tuple[Application, Task, Template]:
    _, application = await service.placement(session, program_id, user_id)
    task = await session.get(Task, task_id, with_for_update=True)
    if task is None or task.application_id != application.id:
        raise ResourceNotFound("Task not found.")
    template = await service.get_or_404(session, Template, task.template_id, "Task")
    return application, task, template


async def _detail(
    session: DbSession, application: Application, task: Task, template: Template
) -> c.TaskDetail:
    return (await service.task_details(session, application, [(task, template)]))[0]


_TASK = _ME + "/{program_id}/tasks/{task_id}"


@router.get(_TASK, response_model=c.TaskDetail)
async def get_task(
    program_id: uuid.UUID, task_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> c.TaskDetail:
    return await _detail(session, *await _own_task(session, program_id, task_id, user.id))


@router.patch(_TASK, response_model=c.TaskDetail)
async def move_task(
    program_id: uuid.UUID,
    task_id: uuid.UUID,
    body: c.TaskMove,
    session: DbSession,
    user: CurrentUser,
) -> c.TaskDetail:
    application, task, template = await _own_task(session, program_id, task_id, user.id)
    if task.status not in ("todo", "in_progress"):
        raise ConflictError("This task is in review or done.")
    task.status = body.status
    await session.commit()
    return await _detail(session, application, task, template)


@router.post(_TASK + "/upload", response_model=UploadTicket, dependencies=[_write_limit])
async def work_upload(
    program_id: uuid.UUID,
    task_id: uuid.UUID,
    body: c.FileRequest,
    session: DbSession,
    user: CurrentUser,
) -> UploadTicket:
    await _own_task(session, program_id, task_id, user.id)
    return await service.upload_ticket(
        _work_prefix(task_id), body, service.WORK_TYPES, service.MAX_WORK_BYTES
    )


@router.post(
    _TASK + "/submissions",
    response_model=c.TaskDetail,
    status_code=201,
    dependencies=[_write_limit],
)
async def submit_work(
    program_id: uuid.UUID,
    task_id: uuid.UUID,
    body: c.SubmissionInput,
    session: DbSession,
    user: CurrentUser,
) -> c.TaskDetail:
    application, task, template = await _own_task(session, program_id, task_id, user.id)
    if task.status not in ("todo", "in_progress"):
        raise ConflictError("This task is already in review or done.")
    if body.kind == "file":
        assert body.file_key is not None
        await service.check_upload(
            body.file_key, _work_prefix(task_id), service.WORK_TYPES, service.MAX_WORK_BYTES
        )
    is_file = body.kind == "file"
    session.add(
        Submission(
            task_id=task_id,
            kind=body.kind,
            url=body.url if body.kind in ("repo", "url") else None,
            text=body.text,
            file_key=body.file_key if is_file else None,
            file_name=body.file_name if is_file else None,
        )
    )
    task.status = "in_review"
    await session.commit()
    return await _detail(session, application, task, template)


@router.get(_TASK + "/submissions/{submission_id}/file", response_model=c.DownloadLink)
async def my_work_file(
    program_id: uuid.UUID,
    task_id: uuid.UUID,
    submission_id: uuid.UUID,
    session: DbSession,
    user: CurrentUser,
) -> c.DownloadLink:
    await _own_task(session, program_id, task_id, user.id)
    row = await session.get(Submission, submission_id)
    if row is None or row.task_id != task_id:
        raise ResourceNotFound("Submission not found.")
    return await service.download(row.file_key, row.file_name or "submission")


@router.get(_ME + "/{program_id}/resources", response_model=list[c.Resource])
async def my_resources(
    program_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> list[c.Resource]:
    program, application = await service.placement(session, program_id, user.id)
    return [
        service.resource(r)
        for r in await service.visible_resources(session, program, application)
    ]


@router.get(_ME + "/{program_id}/resources/{resource_id}/file", response_model=c.DownloadLink)
async def my_resource_file(
    program_id: uuid.UUID, resource_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> c.DownloadLink:
    program, application = await service.placement(session, program_id, user.id)
    visible = await service.visible_resources(session, program, application)
    row: Resource | None = next((r for r in visible if r.id == resource_id), None)
    if row is None:
        raise ResourceNotFound("Resource not found.")
    return await service.download(row.file_key, row.file_name or "file")


@router.get(_ME + "/{program_id}/checkins", response_model=list[c.Checkin])
async def my_checkins(
    program_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> list[c.Checkin]:
    _, application = await service.placement(session, program_id, user.id)
    return await service.checkins(session, application.id)


@router.post(
    _ME + "/{program_id}/checkins",
    response_model=list[c.Checkin],
    status_code=201,
    dependencies=[_write_limit],
)
async def add_checkin(
    program_id: uuid.UUID, body: c.CheckinInput, session: DbSession, user: CurrentUser
) -> list[c.Checkin]:
    program, application = await service.placement(session, program_id, user.id)
    session.add(
        Checkin(
            application_id=application.id,
            week=service.program_week(program),
            **body.model_dump(),
        )
    )
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("You have already checked in this week.") from exc
    await service.completion(session, program, application)
    return await service.checkins(session, application.id)


@router.post(
    _ME + "/{program_id}/checkins/{checkin_id}/replies",
    response_model=list[c.Checkin],
    dependencies=[_write_limit],
)
async def reply_to_checkin(
    program_id: uuid.UUID,
    checkin_id: uuid.UUID,
    body: c.NoteInput,
    session: DbSession,
    user: CurrentUser,
) -> list[c.Checkin]:
    _, application = await service.placement(session, program_id, user.id)
    row = await session.get(Checkin, checkin_id, with_for_update=True)
    if row is None or row.application_id != application.id:
        raise ResourceNotFound("Check-in not found.")
    row.replies = [
        *row.replies,
        {
            "author_name": user.display_name,
            "staff": False,
            "body": body.body,
            "created_at": datetime.now(UTC).isoformat(),
        },
    ]
    await session.commit()
    return await service.checkins(session, application.id)


@router.get(_ME + "/{program_id}/evaluations", response_model=c.Evaluations)
async def my_evaluations(
    program_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> c.Evaluations:
    program, application = await service.placement(session, program_id, user.id)
    return await service.evaluations(session, program, application.id)


@router.put(
    _ME + "/{program_id}/self-review",
    response_model=c.Evaluations,
    dependencies=[_write_limit],
)
async def self_review(
    program_id: uuid.UUID, body: c.EvaluationInput, session: DbSession, user: CurrentUser
) -> c.Evaluations:
    program, application = await service.placement(session, program_id, user.id)
    await session.merge(
        Evaluation(
            application_id=application.id,
            kind="self",
            scores=service.rubric_scores(body.scores, program.rubric, complete=True),
            comment=body.comment,
            author_id=user.id,
            updated_at=datetime.now(UTC),
        )
    )
    await session.commit()
    return await service.evaluations(session, program, application.id)


@router.get(_ME + "/{program_id}/completion", response_model=c.Completion)
async def my_completion(
    program_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> c.Completion:
    program, application = await service.placement(session, program_id, user.id)
    return await service.completion(session, program, application)
