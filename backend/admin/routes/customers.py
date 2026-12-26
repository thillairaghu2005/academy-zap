"""Customer record, tags, notes, bulk enrol, CSV export and import, saved segments.

Reads are open to admins; writes about an account follow the same rule as role changes
(`require_manageable`). Every write, and the export, is audited.
"""

import csv
import io
import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Query
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from admin.models import Segment, StaffNote, UserTag
from admin.routes.users import (
    count_users,
    filtered_users,
    require_manageable,
    user_rows,
)
from commerce import access
from commerce.models import Entitlement
from content.models import Course
from content.repositories.course import CourseRepository
from content.repositories.enrollment import EnrollmentRepository
from content.repositories.progress import ProgressRepository
from content.services.enrollment import EnrollmentService
from gamification.routes.certificates import certificate_summaries
from platform_core.contracts import customers as contracts
from platform_core.core.deps import AdminUser, DbSession
from platform_core.core.exceptions import (
    ConflictError,
    PermissionDenied,
    ResourceNotFound,
    UnprocessableEntity,
)
from platform_core.core.models.user import User
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from platform_core.core.services import password_links
from platform_core.core.services.audit_log import AuditLogService
from support import service as support

router = APIRouter(prefix="/admin", tags=["admin"])

EXPORT_LIMIT = 10_000
IMPORT_LIMIT = 500
_email = TypeAdapter(EmailStr)
_tag = TypeAdapter(contracts.Tag)


async def _audit(
    session: AsyncSession,
    admin: User,
    action: str,
    resource_id: str,
    context: dict[str, Any] | None = None,
    resource_type: str = "user",
) -> None:
    """Commits, together with whatever the caller has pending."""
    await AuditLogService(session).record(
        actor_user_id=admin.id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        context=context,
    )


async def _user(session: AsyncSession, user_id: uuid.UUID) -> User:
    user = await session.get(User, user_id)
    if user is None:
        raise ResourceNotFound("User not found.")
    return user


async def _add_tags(session: AsyncSession, user_id: uuid.UUID, tags: list[str]) -> None:
    if tags:
        rows = [{"user_id": user_id, "tag": tag} for tag in set(tags)]
        await session.execute(insert(UserTag).values(rows).on_conflict_do_nothing())


async def _published_course(session: AsyncSession, course_id: uuid.UUID) -> Course:
    course = await CourseRepository(session).get_published_by_id(course_id)
    if course is None:
        raise ResourceNotFound("Published course not found.")
    return course


async def _enrol(
    session: AsyncSession, user_id: uuid.UUID, course_id: uuid.UUID, *, free: bool
) -> bool:
    """Grant access to a paid course and enrol. False when already enrolled. Commits."""
    if not await access.has_access(session, user_id, free=free, product_id=course_id):
        await access.grant(session, user_id, course_id, kind="course")
        await session.commit()
    if await EnrollmentRepository(session).get(course_id, user_id) is not None:
        return False
    await EnrollmentService(session).enroll(course_id, user_id)
    return True


# -- Users: bulk actions, export, import (static paths come before `{user_id}`) ----------------


@router.get("/users/tags", response_model=list[str])
async def list_tags(session: DbSession, _admin: AdminUser) -> list[str]:
    return list(await session.scalars(select(UserTag.tag).distinct().order_by(UserTag.tag)))


@router.post("/users/bulk/tags", response_model=contracts.BulkResult)
async def bulk_tag(
    body: contracts.BulkTagInput, session: DbSession, admin: AdminUser
) -> contracts.BulkResult:
    updated, skipped = 0, []
    for user_id in dict.fromkeys(body.user_ids):
        try:
            require_manageable(admin, Role((await _user(session, user_id)).role))
        except (PermissionDenied, ResourceNotFound) as exc:
            skipped.append(contracts.SkippedUser(user_id=user_id, reason=exc.detail))
            continue
        await session.execute(
            delete(UserTag).where(UserTag.user_id == user_id, UserTag.tag.in_(body.remove))
        )
        await _add_tags(session, user_id, body.add)
        updated += 1
    await _audit(session, admin, "user.tags", "bulk", body.model_dump(mode="json"))
    return contracts.BulkResult(updated=updated, skipped=skipped)


@router.post("/users/bulk/enrol", response_model=contracts.BulkResult)
async def bulk_enrol(
    body: contracts.BulkEnrolInput, session: DbSession, admin: AdminUser
) -> contracts.BulkResult:
    free = (await _published_course(session, body.course_id)).price_cents == 0
    updated, skipped = 0, []
    for user_id in dict.fromkeys(body.user_ids):
        try:
            user = await _user(session, user_id)
            require_manageable(admin, Role(user.role))
            if not user.is_active:
                raise ConflictError("Account is deactivated.")
            if not await _enrol(session, user_id, body.course_id, free=free):
                raise ConflictError("Already enrolled.")
        except (PermissionDenied, ResourceNotFound, ConflictError) as exc:
            skipped.append(contracts.SkippedUser(user_id=user_id, reason=exc.detail))
            continue
        updated += 1
    await _audit(
        session,
        admin,
        "user.bulk_enrol",
        str(body.course_id),
        body.model_dump(mode="json"),
        resource_type="course",
    )
    return contracts.BulkResult(updated=updated, skipped=skipped)


def _cell(value: object) -> str:
    """Spreadsheets run a cell that starts like a formula; a leading quote makes it text."""
    text = "" if value is None else str(value)
    return f"'{text}" if text.startswith(("=", "+", "-", "@", "\t", "\r", "\n")) else text


@router.get("/users/export", response_model=contracts.UserExport)
async def export_users(
    session: DbSession, admin: AdminUser, filters: Annotated[contracts.UserFilters, Query()]
) -> contracts.UserExport:
    users = list(await session.scalars(filtered_users(filters).limit(EXPORT_LIMIT + 1)))
    if len(users) > EXPORT_LIMIT:
        raise UnprocessableEntity(f"Narrow the filters: more than {EXPORT_LIMIT} users match.")
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(
        ["email", "name", "role", "status", "tags", "last_active_at", "created_at"]
    )
    for row in await user_rows(session, users):
        writer.writerow(
            map(
                _cell,
                [
                    row.email,
                    row.display_name,
                    row.role,
                    "active" if row.is_active else "inactive",
                    ";".join(row.tags),
                    row.last_active_at and row.last_active_at.isoformat(),
                    row.created_at.isoformat(),
                ],
            )
        )
    await _audit(
        session,
        admin,
        "user.export",
        "users",
        {"filters": filters.model_dump(mode="json", exclude_defaults=True), "count": len(users)},
    )
    return contracts.UserExport(csv=out.getvalue())


def _parse_csv(text: str) -> list[dict[str, str]]:
    reader = csv.DictReader(io.StringIO(text.removeprefix("\ufeff")))
    try:
        reader.fieldnames = [(f or "").strip().lower() for f in reader.fieldnames or []]
        rows = [{k: (v or "").strip() for k, v in row.items() if k} for row in reader]
    except csv.Error as exc:
        raise UnprocessableEntity(f"Not a readable CSV file: {exc}") from exc
    if "email" not in reader.fieldnames:
        raise UnprocessableEntity("The CSV needs an `email` column.")
    if len(rows) > IMPORT_LIMIT:
        raise UnprocessableEntity(f"Import at most {IMPORT_LIMIT} rows at a time.")
    return rows


@router.post("/users/import", response_model=contracts.ImportResult)
async def import_users(
    body: contracts.ImportInput, session: DbSession, admin: AdminUser
) -> contracts.ImportResult:
    """Creates learner accounts without a password. Existing accounts keep their profile and
    role; they only gain the row's tags and the enrolment."""
    rows = _parse_csv(body.csv)
    free = True
    if body.course_id:
        free = (await _published_course(session, body.course_id)).price_cents == 0
    results: list[contracts.ImportRow] = []
    for line, row in enumerate(rows, start=2):
        email = row.get("email", "").lower()
        result = contracts.ImportRow(line=line, email=email, status="error")
        results.append(result)
        try:
            _email.validate_python(email)
            tags = [_tag.validate_python(t) for t in row.get("tags", "").split(";") if t.strip()]
        except ValidationError:
            result.detail = "Invalid email or tag."
            continue
        name = row.get("name") or row.get("display_name") or email.split("@")[0]
        if len(email) > 320 or len(name) > 120 or "\x00" in name:
            result.detail = "Email or name is too long or unreadable."
            continue
        created_id = await session.scalar(
            insert(User)
            .values(id=uuid.uuid4(), email=email, display_name=name, role=Role.STUDENT)
            .on_conflict_do_nothing(index_elements=[User.email])
            .returning(User.id)
        )
        user = await UserRepository(session).get_by_email(email)
        assert user is not None  # inserted above, or the conflicting row
        try:
            require_manageable(admin, Role(user.role))
        except PermissionDenied as exc:
            result.detail = exc.detail
            continue
        result.user_id = user.id
        result.status = "created" if created_id else "existing"
        await _add_tags(session, user.id, tags)
        if created_id:
            url, expires_at = await password_links.issue(session, user)
            result.password_link = contracts.PasswordLink(url=url, expires_at=expires_at)
        await session.commit()
        if body.course_id:
            if user.is_active:
                await _enrol(session, user.id, body.course_id, free=free)
            else:
                result.detail = "Deactivated account: not enrolled."
    await _audit(
        session,
        admin,
        "user.import",
        "users",
        {
            "course_id": str(body.course_id) if body.course_id else None,
            "created": [str(r.user_id) for r in results if r.status == "created"],
            "existing": [str(r.user_id) for r in results if r.status == "existing"],
        },
    )
    return contracts.ImportResult(rows=results)


# -- Segments ----------------------------------------------------------------------------------


async def _segment(session: AsyncSession, row: Segment) -> contracts.Segment:
    filters = contracts.UserFilters.model_validate(row.filters)
    return contracts.Segment(
        id=row.id,
        name=row.name,
        filters=filters,
        user_count=await count_users(session, filters),
        created_at=row.created_at,
    )


@router.get("/segments", response_model=list[contracts.Segment])
async def list_segments(session: DbSession, _admin: AdminUser) -> list[contracts.Segment]:
    rows = await session.scalars(select(Segment).order_by(Segment.name))
    return [await _segment(session, row) for row in rows]


@router.post("/segments", response_model=contracts.Segment, status_code=201)
async def create_segment(
    body: contracts.SegmentInput, session: DbSession, admin: AdminUser
) -> contracts.Segment:
    row = Segment(name=body.name, filters=body.filters.model_dump(mode="json"))
    try:
        async with session.begin_nested():
            session.add(row)
    except IntegrityError as exc:
        raise ConflictError("A segment with this name already exists.") from exc
    await _audit(
        session,
        admin,
        "segment.create",
        str(row.id),
        body.model_dump(mode="json"),
        resource_type="segment",
    )
    await session.refresh(row)
    return await _segment(session, row)


@router.delete("/segments/{segment_id}", status_code=204)
async def delete_segment(segment_id: uuid.UUID, session: DbSession, admin: AdminUser) -> None:
    row = await session.get(Segment, segment_id)
    if row is None:
        raise ResourceNotFound("Segment not found.")
    await session.delete(row)
    await _audit(
        session,
        admin,
        "segment.delete",
        str(segment_id),
        {"name": row.name},
        resource_type="segment",
    )


# -- One customer ------------------------------------------------------------------------------


@router.get("/users/{user_id}", response_model=contracts.CustomerRecord)
async def get_customer(
    user_id: uuid.UUID, session: DbSession, _admin: AdminUser
) -> contracts.CustomerRecord:
    user = await _user(session, user_id)
    courses = CourseRepository(session)
    progress = ProgressRepository(session)
    enrollments = []
    for row in await EnrollmentRepository(session).list_for_user(user_id):
        course = await courses.get_by_id(row.course_id)
        if course is None:
            continue
        enrollments.append(
            contracts.CustomerEnrollment(
                course_id=row.course_id,
                course_title=course.title,
                status=row.status,
                progress_pct=float(row.progress_pct),
                completed_lessons=len(
                    await progress.completed_lesson_ids(row.course_id, user_id)
                ),
                total_lessons=sum(len(module.lessons) for module in course.modules),
                enrolled_at=row.enrolled_at,
                updated_at=row.updated_at,
            )
        )
    entitlements = await session.scalars(
        select(Entitlement)
        .where(Entitlement.user_id == user_id)
        .order_by(Entitlement.granted_at.desc(), Entitlement.product_id)
    )
    notes = list(
        await session.scalars(
            select(StaffNote)
            .where(StaffNote.user_id == user_id)
            .order_by(StaffNote.created_at.desc())
        )
    )
    authors = await UserRepository(session).get_by_ids({n.author_id for n in notes})
    names = {a.id: a.display_name for a in authors}
    profile = (await user_rows(session, [user]))[0]
    return contracts.CustomerRecord(
        user=contracts.CustomerProfile(
            **profile.model_dump(), has_password=user.hashed_password is not None
        ),
        enrollments=enrollments,
        entitlements=[
            contracts.CustomerEntitlement.model_validate(e, from_attributes=True)
            for e in entitlements
        ],
        certificates=await certificate_summaries(session, user_id),
        tickets=await support.list_tickets(session, staff=True, owner=user_id),
        notes=[
            contracts.StaffNote(
                id=n.id,
                author_name=names.get(n.author_id, "Deleted user"),
                body=n.body,
                created_at=n.created_at,
            )
            for n in notes
        ],
    )


@router.post("/users/{user_id}/notes", response_model=contracts.StaffNote, status_code=201)
async def add_note(
    user_id: uuid.UUID, body: contracts.NoteInput, session: DbSession, admin: AdminUser
) -> contracts.StaffNote:
    require_manageable(admin, Role((await _user(session, user_id)).role))
    note = StaffNote(id=uuid.uuid4(), user_id=user_id, author_id=admin.id, body=body.body)
    session.add(note)
    await session.flush()
    result = contracts.StaffNote(
        id=note.id, author_name=admin.display_name, body=note.body, created_at=note.created_at
    )
    await _audit(session, admin, "user.note", str(user_id), {"note_id": str(note.id)})
    return result


@router.post("/users/{user_id}/password-link", response_model=contracts.PasswordLink)
async def create_password_link(
    user_id: uuid.UUID, session: DbSession, admin: AdminUser
) -> contracts.PasswordLink:
    user = await _user(session, user_id)
    require_manageable(admin, Role(user.role))
    url, expires_at = await password_links.issue(session, user)
    await _audit(session, admin, "user.password_link", str(user_id))
    return contracts.PasswordLink(url=url, expires_at=expires_at)
