"""`/admin/internships/*`: any staff user (author, admin, super admin). Every write is audited."""

import uuid
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any

from fastapi import APIRouter
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from content import read_api as content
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
from judge import read_api as judge
from platform_core.contracts import internships as c
from platform_core.contracts.content import UploadTicket
from platform_core.core.deps import DbSession, require_role
from platform_core.core.exceptions import ConflictError, ResourceNotFound, UnprocessableEntity
from platform_core.core.models.user import User
from platform_core.core.rbac import STAFF_ROLES, Role
from platform_core.core.services.audit_log import AuditLogService

StaffUser = Annotated[User, require_role(*STAFF_ROLES)]
router = APIRouter(prefix="/admin/internships", tags=["internships"])


async def _audit(
    session: AsyncSession,
    staff: User,
    action: str,
    resource_id: object,
    context: dict[str, Any] | None = None,
) -> None:
    """Commits, together with whatever the caller has pending."""
    await AuditLogService(session).record(
        actor_user_id=staff.id,
        action=f"internship.{action}",
        resource_type="internship",
        resource_id=str(resource_id),
        context=context,
    )


async def _program(session: AsyncSession, program_id: uuid.UUID) -> Program:
    return await service.get_or_404(session, Program, program_id, "Program")


async def _application(session: AsyncSession, application_id: uuid.UUID) -> Application:
    return await service.get_or_404(session, Application, application_id, "Application")


async def _intern(session: AsyncSession, application_id: uuid.UUID) -> tuple[Program, Application]:
    application = await _application(session, application_id)
    if application.stage != "accepted":
        raise ResourceNotFound("Intern not found.")
    return await _program(session, application.program_id), application


async def _screening_or_task_problem(session: AsyncSession, problem_id: uuid.UUID | None) -> None:
    if problem_id is None:
        return
    problem = await judge.get_published_problem(session, problem_id)
    # Applicants and interns have not necessarily paid, so it must be open to them.
    if problem is None or not problem.is_free:
        raise UnprocessableEntity("Choose a published, free judge problem.")


async def _check_program(session: AsyncSession, data: c.ProgramInput) -> None:
    await _screening_or_task_problem(session, data.screening_problem_id)
    for course_id in data.course_ids:
        if await content.get_course(session, course_id) is None:
            raise UnprocessableEntity("A required course does not exist.")
    mentors = await service.users(session, set(data.mentor_ids))
    if any(
        m not in mentors or not mentors[m].is_active or Role(mentors[m].role) not in STAFF_ROLES
        for m in data.mentor_ids
    ):
        raise UnprocessableEntity("Mentors must be active staff.")


def _fields(data: c.ProgramInput) -> dict[str, Any]:
    return {name: getattr(data, name) for name in c.ProgramInput.model_fields} | {
        "rubric": [r.model_dump() for r in data.rubric]
    }


# --- Static paths first: `/{program_id}` would swallow them -------------------------------------


@router.get("/staff", response_model=list[c.Person])
async def list_staff(session: DbSession, _staff: StaffUser) -> list[c.Person]:
    rows = await session.scalars(
        select(User)
        .where(User.role.in_(STAFF_ROLES), User.is_active)
        .order_by(User.display_name, User.id)
    )
    return [c.Person(id=u.id, display_name=u.display_name) for u in rows]


@router.get("/review", response_model=list[c.ReviewItem])
async def review_queue(session: DbSession, _staff: StaffUser) -> list[c.ReviewItem]:
    """Waiting for review, oldest first."""
    # ponytail: first 200 only; page it if reviewers ever fall that far behind.
    rows = await session.execute(
        select(Task, Template, Application, Program)
        .join(Submission, (Submission.task_id == Task.id) & Submission.decision.is_(None))
        .join(Template, Template.id == Task.template_id)
        .join(Application, Application.id == Task.application_id)
        .join(Program, Program.id == Application.program_id)
        .order_by(Submission.created_at)
        .limit(200)
    )
    items = []
    for task, template, application, program in rows:
        people = await service.users(session, {application.user_id})
        detail = await service.task_details(session, application, [(task, template)])
        items.append(
            c.ReviewItem(
                program_id=program.id,
                program_title=program.title,
                application_id=application.id,
                intern_name=service.applicant(people, application.user_id).display_name,
                task=detail[0],
            )
        )
    return items


async def _submission(
    session: AsyncSession, submission_id: uuid.UUID
) -> tuple[Submission, Task]:
    row = await service.get_or_404(session, Submission, submission_id, "Submission")
    return row, await service.get_or_404(session, Task, row.task_id, "Task")


@router.get("/submissions/{submission_id}/file", response_model=c.DownloadLink)
async def work_file(
    submission_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> c.DownloadLink:
    row, _ = await _submission(session, submission_id)
    return await service.download(row.file_key, row.file_name or "submission")


@router.post("/submissions/{submission_id}/review", response_model=c.TaskDetail)
async def review(
    submission_id: uuid.UUID, body: c.ReviewInput, session: DbSession, staff: StaffUser
) -> c.TaskDetail:
    row, task = await _submission(session, submission_id)
    await session.refresh(task, with_for_update=True)
    await session.refresh(row)
    if row.decision is not None or task.status != "in_review":
        raise ConflictError("This submission has already been reviewed.")
    program, application = await _intern(session, task.application_id)
    if application.user_id == staff.id:
        raise ConflictError("Someone else has to review your own work.")
    template = await service.get_or_404(session, Template, task.template_id, "Task")
    row.scores = [
        {"name": s["name"], "score": s["score"]}
        for s in service.rubric_scores(body.scores, template.rubric, complete=False)
    ]
    row.decision = body.decision
    row.feedback = body.feedback
    row.reviewer_id = staff.id
    row.reviewed_at = datetime.now(UTC)
    task.status = "done" if body.decision == "approved" else "in_progress"
    await _audit(session, staff, "review", submission_id, {"decision": body.decision})
    await service.completion(session, program, application)
    return (await service.task_details(session, application, [(task, template)]))[0]


@router.patch("/applications/{application_id}", response_model=c.StaffApplication)
async def update_application(
    application_id: uuid.UUID, body: c.ApplicationPatch, session: DbSession, staff: StaffUser
) -> c.StaffApplication:
    application = await _application(session, application_id)
    await session.refresh(application, with_for_update=True)
    changes = body.model_dump(exclude_unset=True)
    if changes.get("stage") and application.stage == "accepted":
        raise ConflictError("This person has already accepted the offer.")
    for name, value in changes.items():
        # Only these two can be cleared.
        if value is not None or name in ("rating", "next_step_at"):
            setattr(application, name, value)
    application.updated_at = datetime.now(UTC)
    await _audit(
        session, staff, "application.update", application_id, body.model_dump(
            mode="json", exclude_unset=True
        )
    )
    return (await service.staff_applications(session, [application]))[0]


@router.post("/applications/{application_id}/notes", response_model=c.StaffApplication)
async def add_note(
    application_id: uuid.UUID, body: c.NoteInput, session: DbSession, staff: StaffUser
) -> c.StaffApplication:
    application = await _application(session, application_id)
    await session.refresh(application, with_for_update=True)
    application.notes = [
        *application.notes,
        {
            "author_name": staff.display_name,
            "body": body.body,
            "created_at": datetime.now(UTC).isoformat(),
        },
    ]
    await _audit(session, staff, "application.note", application_id)
    return (await service.staff_applications(session, [application]))[0]


@router.get("/applications/{application_id}/resume", response_model=c.DownloadLink)
async def resume(
    application_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> c.DownloadLink:
    application = await _application(session, application_id)
    return await service.download(application.resume_key, f"resume-{application.id}.pdf")


@router.get("/interns/{application_id}", response_model=c.InternDetail)
async def intern_detail(
    application_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> c.InternDetail:
    program, application = await _intern(session, application_id)
    completion = await service.completion(session, program, application)
    row = (await service.intern_rows(session, program, [application]))[0]
    return c.InternDetail(
        **dict(row),
        program_id=program.id,
        tasks=await service.task_details(
            session, application, await service.task_rows(session, application.id)
        ),
        checkins=await service.checkins(session, application.id),
        evaluations=await service.evaluations(session, program, application.id),
        completion=completion,
    )


@router.put(
    "/interns/{application_id}/evaluations/{kind}", response_model=c.Evaluations
)
async def evaluate(
    application_id: uuid.UUID,
    kind: c.EvaluationKind,
    body: c.EvaluationInput,
    session: DbSession,
    staff: StaffUser,
) -> c.Evaluations:
    program, application = await _intern(session, application_id)
    if kind == "self":
        raise UnprocessableEntity("Only the intern writes the self-review.")
    if application.user_id == staff.id:
        raise ConflictError("Someone else has to evaluate you.")
    await session.merge(
        Evaluation(
            application_id=application.id,
            kind=kind,
            scores=service.rubric_scores(body.scores, program.rubric, complete=True),
            comment=body.comment,
            author_id=staff.id,
            updated_at=datetime.now(UTC),
        )
    )
    await _audit(session, staff, f"evaluate.{kind}", application_id)
    await service.completion(session, program, application)
    return await service.evaluations(session, program, application.id)


@router.post("/checkins/{checkin_id}/replies", response_model=c.Checkin)
async def reply(
    checkin_id: uuid.UUID, body: c.NoteInput, session: DbSession, staff: StaffUser
) -> c.Checkin:
    row = await service.get_or_404(session, Checkin, checkin_id, "Check-in")
    await session.refresh(row, with_for_update=True)
    row.replies = [
        *row.replies,
        {
            "author_name": staff.display_name,
            "staff": True,
            "body": body.body,
            "created_at": datetime.now(UTC).isoformat(),
        },
    ]
    await _audit(session, staff, "checkin.reply", checkin_id)
    return service.checkin(row)


# --- Task templates -----------------------------------------------------------------------------


async def _template_read(session: AsyncSession, row: Template) -> c.Template:
    count = await session.scalar(
        select(func.count()).select_from(Task).where(Task.template_id == row.id)
    )
    return c.Template(
        **{name: getattr(row, name) for name in c.TemplateInput.model_fields},
        id=row.id,
        assigned_count=count or 0,
    )


@router.put("/templates/{template_id}", response_model=c.Template)
async def update_template(
    template_id: uuid.UUID, body: c.TemplateInput, session: DbSession, staff: StaffUser
) -> c.Template:
    row = await service.get_or_404(session, Template, template_id, "Template")
    await _screening_or_task_problem(session, body.problem_id)
    for name, value in body.model_dump().items():
        setattr(row, name, value)
    await _audit(session, staff, "template.update", template_id)
    return await _template_read(session, row)


@router.delete("/templates/{template_id}", status_code=204)
async def delete_template(template_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    row = await service.get_or_404(session, Template, template_id, "Template")
    if (await _template_read(session, row)).assigned_count:
        raise ConflictError("This task is assigned to interns.")
    await session.delete(row)
    await _audit(session, staff, "template.delete", template_id)


# --- Resources ----------------------------------------------------------------------------------


def _resource_prefix(program_id: uuid.UUID) -> str:
    return f"internships/resources/{program_id}/"


async def _set_resource(session: AsyncSession, row: Resource, data: c.ResourceInput) -> None:
    fields = data.model_dump()
    if data.application_id is not None:
        application = await _application(session, data.application_id)
        if application.program_id != row.program_id:
            raise UnprocessableEntity("That intern is not in this program.")
    if data.kind == "file":
        if data.file_key is None:
            # An edit that keeps the current file.
            if row.file_key is None:
                raise UnprocessableEntity("Upload the file first.")
            del fields["file_key"], fields["file_name"]
        else:
            await service.check_upload(
                data.file_key,
                _resource_prefix(row.program_id),
                service.WORK_TYPES,
                service.MAX_WORK_BYTES,
            )
    else:
        fields["file_key"] = fields["file_name"] = None
    if data.kind in ("link", "recording") and data.url is None:
        raise UnprocessableEntity("Add the link.")
    if data.kind == "course" and (
        data.course_id is None or await content.get_course(session, data.course_id) is None
    ):
        raise UnprocessableEntity("Choose a course.")
    for name, value in fields.items():
        setattr(row, name, value)


@router.put("/resources/{resource_id}", response_model=c.Resource)
async def update_resource(
    resource_id: uuid.UUID, body: c.ResourceInput, session: DbSession, staff: StaffUser
) -> c.Resource:
    row = await service.get_or_404(session, Resource, resource_id, "Resource")
    await _set_resource(session, row, body)
    await _audit(session, staff, "resource.update", resource_id)
    return service.resource(row)


@router.delete("/resources/{resource_id}", status_code=204)
async def delete_resource(resource_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    row = await service.get_or_404(session, Resource, resource_id, "Resource")
    await session.delete(row)
    await _audit(session, staff, "resource.delete", resource_id)


@router.get("/resources/{resource_id}/file", response_model=c.DownloadLink)
async def resource_file(
    resource_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> c.DownloadLink:
    row = await service.get_or_404(session, Resource, resource_id, "Resource")
    return await service.download(row.file_key, row.file_name or "file")


# --- Programs -----------------------------------------------------------------------------------


@router.get("", response_model=list[c.Program])
async def list_programs(session: DbSession, _staff: StaffUser) -> list[c.Program]:
    rows = await session.scalars(select(Program).order_by(Program.starts_on.desc(), Program.title))
    return [await service.program_read(session, p) for p in rows]


@router.post("", response_model=c.Program, status_code=201)
async def create_program(body: c.ProgramInput, session: DbSession, staff: StaffUser) -> c.Program:
    await _check_program(session, body)
    program = Program(id=uuid.uuid4(), **_fields(body))
    session.add(program)
    await _audit(session, staff, "program.create", program.id)
    return await service.program_read(session, program)


@router.get("/{program_id}", response_model=c.Program)
async def get_program(program_id: uuid.UUID, session: DbSession, _staff: StaffUser) -> c.Program:
    return await service.program_read(session, await _program(session, program_id))


@router.put("/{program_id}", response_model=c.Program)
async def update_program(
    program_id: uuid.UUID, body: c.ProgramInput, session: DbSession, staff: StaffUser
) -> c.Program:
    program = await _program(session, program_id)
    await _check_program(session, body)
    for name, value in _fields(body).items():
        setattr(program, name, value)
    await _audit(session, staff, "program.update", program_id)
    return await service.program_read(session, program)


def _copy(row: Any, **changes: Any) -> Any:
    skip = {"id", "created_at"}
    values = {
        attr.key: getattr(row, attr.key)
        for attr in row.__mapper__.column_attrs
        if attr.key not in skip
    }
    return type(row)(**(values | changes))


@router.post("/{program_id}/duplicate", response_model=c.Program, status_code=201)
async def duplicate_program(
    program_id: uuid.UUID, body: c.DuplicateInput, session: DbSession, staff: StaffUser
) -> c.Program:
    """A new draft with the same setup, task templates and cohort-wide resources."""
    source = await _program(session, program_id)
    if body.ends_on < body.starts_on:
        raise UnprocessableEntity("The end date is before the start date.")
    program: Program = _copy(
        source, id=uuid.uuid4(), status="draft", apply_by=None, **body.model_dump()
    )
    session.add(program)
    await session.flush()
    for template in await session.scalars(
        select(Template).where(Template.program_id == program_id)
    ):
        session.add(_copy(template, program_id=program.id))
    for row in await session.scalars(
        select(Resource).where(
            Resource.program_id == program_id,
            Resource.application_id.is_(None),
            Resource.group == "",
            Resource.kind != "announcement",
        )
    ):
        session.add(_copy(row, program_id=program.id))
    await _audit(session, staff, "program.duplicate", program.id, {"from": str(program_id)})
    return await service.program_read(session, program)


@router.get("/{program_id}/applications", response_model=list[c.StaffApplication])
async def list_applications(
    program_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> list[c.StaffApplication]:
    await _program(session, program_id)
    rows = await session.scalars(
        select(Application)
        .where(Application.program_id == program_id)
        .order_by(Application.applied_at)
    )
    return await service.staff_applications(session, list(rows))


@router.post("/{program_id}/applications/bulk", response_model=c.BulkMoved)
async def bulk_move(
    program_id: uuid.UUID, body: c.BulkStage, session: DbSession, staff: StaffUser
) -> c.BulkMoved:
    """Accepted applications, and ids from another program, are skipped."""
    rows = list(
        await session.scalars(
            select(Application)
            .where(
                Application.program_id == program_id,
                Application.id.in_(body.application_ids),
                Application.stage != "accepted",
            )
            .with_for_update()
        )
    )
    for row in rows:
        row.stage = body.stage
        row.updated_at = datetime.now(UTC)
    await _audit(session, staff, "application.bulk", program_id, body.model_dump(mode="json"))
    return c.BulkMoved(updated=len(rows), skipped=len(set(body.application_ids)) - len(rows))


async def _interns(session: AsyncSession, program_id: uuid.UUID) -> list[Application]:
    rows = await session.scalars(
        select(Application)
        .where(Application.program_id == program_id, Application.stage == "accepted")
        .order_by(Application.accepted_at)
    )
    return list(rows)


@router.get("/{program_id}/interns", response_model=list[c.InternRow])
async def list_interns(
    program_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> list[c.InternRow]:
    program = await _program(session, program_id)
    return await service.intern_rows(session, program, await _interns(session, program_id))


@router.get("/{program_id}/tasks", response_model=list[c.Template])
async def list_templates(
    program_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> list[c.Template]:
    await _program(session, program_id)
    rows = await session.scalars(
        select(Template)
        .where(Template.program_id == program_id)
        .order_by(Template.week, Template.title)
    )
    return [await _template_read(session, row) for row in rows]


@router.post("/{program_id}/tasks", response_model=c.Template, status_code=201)
async def create_template(
    program_id: uuid.UUID, body: c.TemplateInput, session: DbSession, staff: StaffUser
) -> c.Template:
    await _program(session, program_id)
    await _screening_or_task_problem(session, body.problem_id)
    row = Template(id=uuid.uuid4(), program_id=program_id, **body.model_dump())
    session.add(row)
    await _audit(session, staff, "template.create", row.id)
    return await _template_read(session, row)


@router.post("/{program_id}/assignments", response_model=c.AssignResult)
async def assign(
    program_id: uuid.UUID, body: c.AssignInput, session: DbSession, staff: StaffUser
) -> c.AssignResult:
    # The lock keeps two assignments of the same task apart.
    program = await service.get_or_404(session, Program, program_id, "Program")
    await session.refresh(program, with_for_update=True)
    templates = list(
        await session.scalars(
            select(Template).where(
                Template.program_id == program_id, Template.id.in_(body.template_ids)
            )
        )
    )
    interns = await _interns(session, program_id)
    if body.application_ids:
        interns = [a for a in interns if a.id in body.application_ids]
        if len(interns) != len(set(body.application_ids)):
            raise UnprocessableEntity("Some of those people are not interns of this program.")
    elif body.group:
        interns = [a for a in interns if a.group == body.group]
    if len(templates) != len(set(body.template_ids)) or not interns:
        raise UnprocessableEntity("There is nothing to assign.")

    existing = {
        (row.application_id, row.template_id)
        for row in await session.scalars(
            select(Task).where(Task.template_id.in_(body.template_ids))
        )
    }
    start: date = body.start_on or program.starts_on
    added = [
        Task(
            application_id=a.id,
            template_id=t.id,
            due_on=start + timedelta(days=t.due_offset_days),
        )
        for a in interns
        for t in templates
        if (a.id, t.id) not in existing
    ]
    session.add_all(added)
    await _audit(session, staff, "assign", program_id, body.model_dump(mode="json"))
    return c.AssignResult(
        assigned=len(added), skipped=len(interns) * len(templates) - len(added)
    )


@router.get("/{program_id}/resources", response_model=list[c.Resource])
async def list_resources(
    program_id: uuid.UUID, session: DbSession, _staff: StaffUser
) -> list[c.Resource]:
    await _program(session, program_id)
    rows = await session.scalars(
        select(Resource)
        .where(Resource.program_id == program_id)
        .order_by(Resource.pinned.desc(), Resource.week.desc(), Resource.created_at.desc())
    )
    return [service.resource(r) for r in rows]


@router.post("/{program_id}/resources", response_model=c.Resource, status_code=201)
async def create_resource(
    program_id: uuid.UUID, body: c.ResourceInput, session: DbSession, staff: StaffUser
) -> c.Resource:
    await _program(session, program_id)
    row = Resource(id=uuid.uuid4(), program_id=program_id)
    await _set_resource(session, row, body)
    session.add(row)
    await _audit(session, staff, "resource.create", row.id)
    return service.resource(row)


@router.post("/{program_id}/resources/upload", response_model=UploadTicket)
async def resource_upload(
    program_id: uuid.UUID, body: c.FileRequest, session: DbSession, _staff: StaffUser
) -> UploadTicket:
    await _program(session, program_id)
    return await service.upload_ticket(
        _resource_prefix(program_id), body, service.WORK_TYPES, service.MAX_WORK_BYTES
    )
