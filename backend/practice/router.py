"""Mentors, interview practice, own profile and the opt-in public profile (`/u/{handle}`).
Staff writes are under `/admin` and audited."""

import re
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from content.services import media
from gamification.projections.badges import BadgeEvaluator
from gamification.routes.certificates import certificate_summaries
from judge import read_api as judge
from platform_core.contracts import practice as c
from platform_core.contracts.content import UploadTicket
from platform_core.core.deps import CurrentUser, DbSession, require_role
from platform_core.core.exceptions import ConflictError, ResourceNotFound, UnprocessableEntity
from platform_core.core.models.user import User
from platform_core.core.rate_limiting import CompatibleRateLimiter
from platform_core.core.rate_limits import PUBLIC_RATE_LIMIT
from platform_core.core.rbac import STAFF_ROLES
from platform_core.core.registry import register_subsystem
from platform_core.core.services.audit_log import AuditLogService
from practice.models import Interview, Mentor, UserProfile

router = APIRouter(tags=["practice"])
StaffUser = Annotated[User, require_role(*STAFF_ROLES)]
_write_limit = Depends(CompatibleRateLimiter(times=10, seconds=60))
_public_limit = Depends(
    CompatibleRateLimiter(times=PUBLIC_RATE_LIMIT.times, seconds=PUBLIC_RATE_LIMIT.seconds)
)

MAX_PHOTO_BYTES = 2 * 1024**2
_PHOTO_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


async def _get[T: (Mentor, Interview)](
    session: AsyncSession, model: type[T], item_id: uuid.UUID
) -> T:
    row = await session.get(model, item_id)
    if row is None:
        raise ResourceNotFound("Not found.")
    return row


async def _list[T: (Mentor, Interview)](session: AsyncSession, model: type[T]) -> list[T]:
    return list(await session.scalars(select(model).order_by(model.created_at, model.id)))


async def _audit(session: AsyncSession, staff: User, action: str, item_id: uuid.UUID) -> None:
    """Commits, together with whatever the caller has pending. `action` is `kind.verb`."""
    await AuditLogService(session).record(
        actor_user_id=staff.id,
        action=action,
        resource_type=action.split(".")[0],
        resource_id=str(item_id),
    )


def _mentor(row: Mentor) -> c.Mentor:
    return c.Mentor.model_validate(row, from_attributes=True)


def _interview(row: Interview) -> c.Interview:
    return c.Interview.model_validate(row, from_attributes=True)


# -- Mentors (public) ----------------------------------------------------------


@router.get("/mentors", response_model=list[c.Mentor], dependencies=[_public_limit])
async def list_mentors(session: DbSession) -> list[c.Mentor]:
    return [_mentor(row) for row in await _list(session, Mentor) if row.published]


@router.get("/mentors/{mentor_id}", response_model=c.Mentor, dependencies=[_public_limit])
async def get_mentor(mentor_id: uuid.UUID, session: DbSession) -> c.Mentor:
    row = await _get(session, Mentor, mentor_id)
    if not row.published:
        raise ResourceNotFound("Not found.")
    return _mentor(row)


@router.get("/admin/mentors", response_model=list[c.Mentor])
async def list_all_mentors(session: DbSession, _staff: StaffUser) -> list[c.Mentor]:
    return [_mentor(row) for row in await _list(session, Mentor)]


@router.post("/admin/mentors", response_model=c.Mentor, status_code=201)
async def create_mentor(body: c.MentorInput, session: DbSession, staff: StaffUser) -> c.Mentor:
    row = Mentor(**body.model_dump())
    session.add(row)
    await session.flush()
    await _audit(session, staff, "mentor.create", row.id)
    return _mentor(row)


@router.put("/admin/mentors/{mentor_id}", response_model=c.Mentor)
async def update_mentor(
    mentor_id: uuid.UUID, body: c.MentorInput, session: DbSession, staff: StaffUser
) -> c.Mentor:
    row = await _get(session, Mentor, mentor_id)
    for field, value in body.model_dump().items():
        setattr(row, field, value)
    await _audit(session, staff, "mentor.update", row.id)
    return _mentor(row)


@router.delete("/admin/mentors/{mentor_id}", status_code=204)
async def delete_mentor(mentor_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    await session.delete(await _get(session, Mentor, mentor_id))
    await _audit(session, staff, "mentor.delete", mentor_id)


# -- Interview practice --------------------------------------------------------


@router.get("/interviews", response_model=list[c.Interview])
async def list_interviews(session: DbSession, _user: CurrentUser) -> list[c.Interview]:
    return [_interview(row) for row in await _list(session, Interview) if row.published]


@router.get("/admin/interviews", response_model=list[c.Interview])
async def list_all_interviews(session: DbSession, _staff: StaffUser) -> list[c.Interview]:
    return [_interview(row) for row in await _list(session, Interview)]


@router.post("/admin/interviews", response_model=c.Interview, status_code=201)
async def create_interview(
    body: c.InterviewInput, session: DbSession, staff: StaffUser
) -> c.Interview:
    row = Interview(**body.model_dump())
    session.add(row)
    await session.flush()
    await _audit(session, staff, "interview.create", row.id)
    return _interview(row)


@router.put("/admin/interviews/{interview_id}", response_model=c.Interview)
async def update_interview(
    interview_id: uuid.UUID, body: c.InterviewInput, session: DbSession, staff: StaffUser
) -> c.Interview:
    row = await _get(session, Interview, interview_id)
    for field, value in body.model_dump().items():
        setattr(row, field, value)
    await _audit(session, staff, "interview.update", row.id)
    return _interview(row)


@router.delete("/admin/interviews/{interview_id}", status_code=204)
async def delete_interview(interview_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    await session.delete(await _get(session, Interview, interview_id))
    await _audit(session, staff, "interview.delete", interview_id)


# -- Own profile ---------------------------------------------------------------


async def _profile(session: AsyncSession, user: User) -> UserProfile:
    profile = await session.get(UserProfile, user.id)
    if profile is None:
        profile = UserProfile(
            user_id=user.id,
            headline="",
            bio="",
            links=[],
            skills=[],
            public=False,
            public_name="",
        )
        session.add(profile)
    return profile


async def _view(session: AsyncSession, user: User) -> c.Profile:
    profile = await _profile(session, user)
    key = profile.photo_key
    return c.Profile(
        name=user.display_name,
        email=user.email,
        headline=profile.headline,
        bio=profile.bio,
        links=[c.ProfileLink(**link) for link in profile.links],
        skills=profile.skills,
        public=profile.public,
        handle=profile.handle,
        public_name=profile.public_name,
        # "attachment" does not stop an <img> from showing it.
        photo_url=await media.private_download_url(key, "photo") if key else None,
    )


@router.get("/me/profile", response_model=c.Profile)
async def get_profile(session: DbSession, user: CurrentUser) -> c.Profile:
    return await _view(session, user)


@router.put("/me/profile", response_model=c.Profile, dependencies=[_write_limit])
async def save_profile(body: c.ProfileInput, session: DbSession, user: CurrentUser) -> c.Profile:
    if body.public and not (body.handle and body.public_name.strip()):
        raise UnprocessableEntity("A public profile needs a handle and a public name.")
    profile = await _profile(session, user)
    user.display_name = body.name
    for field, value in body.model_dump(exclude={"name"}).items():
        setattr(profile, field, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("That handle is taken.") from exc
    return await _view(session, user)


def _photo_prefix(user: User) -> str:
    return f"profiles/{user.id}/"


@router.post("/me/profile/photo/upload", response_model=UploadTicket, dependencies=[_write_limit])
async def upload_photo(body: c.PhotoRequest, user: CurrentUser) -> UploadTicket:
    if body.size_bytes > MAX_PHOTO_BYTES:
        raise UnprocessableEntity("The photo is larger than 2 MB.")
    key = f"{_photo_prefix(user)}{uuid.uuid4().hex}.{_PHOTO_TYPES[body.content_type]}"
    return await media.presign_post(key, body.content_type, MAX_PHOTO_BYTES)


@router.put("/me/profile/photo", response_model=c.Profile, dependencies=[_write_limit])
async def set_photo(body: c.PhotoConfirm, session: DbSession, user: CurrentUser) -> c.Profile:
    if body.key is not None:
        # Exactly the shape `upload_photo` issues for this user.
        pattern = re.escape(_photo_prefix(user)) + r"[0-9a-f]{32}\.(jpg|png|webp)"
        if not re.fullmatch(pattern, body.key):
            raise UnprocessableEntity("That file was not uploaded for your profile.")
        head = await media.head_upload(body.key)
        if head is None or head["ContentType"] not in _PHOTO_TYPES:
            raise UnprocessableEntity("The photo has not been uploaded.")
    profile = await _profile(session, user)
    old, profile.photo_key = profile.photo_key, body.key
    await session.commit()
    if old and old != body.key:
        await media.delete_object(old)
    return await _view(session, user)


# -- Public profile ------------------------------------------------------------


@router.get("/u/{handle}", response_model=c.PublicProfile, dependencies=[_public_limit])
async def public_profile(handle: str, session: DbSession) -> c.PublicProfile:
    row = (
        await session.execute(
            select(UserProfile, User)
            .join(User, User.id == UserProfile.user_id)
            .where(UserProfile.handle == handle.lower(), UserProfile.public, User.is_active)
        )
    ).first()
    if row is None:
        raise ResourceNotFound("Profile not found.")
    profile, user = row
    credentials = [
        c.PublicCredential(title=cert.course_title, issued_at=cert.issued_at)
        for cert in await certificate_summaries(session, user.id)
        if cert.status == "verified"
    ] + [
        c.PublicCredential(title=badge["name"], issued_at=badge["earned_at"])
        for badge in await BadgeEvaluator(session).list_badges_for_user(user.id)
        if badge["status"] == "verified"
    ]
    return c.PublicProfile(
        handle=profile.handle,
        name=profile.public_name,
        credentials=credentials,
        problems=[
            c.SolvedProblem(id=p.id, title=p.title, difficulty=p.difficulty)
            for p in await judge.solved_problems(session, user.id)
        ],
    )


register_subsystem("practice", router)
