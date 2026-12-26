"""Admin customer contracts — mirror of `lib/contracts/customers.ts`."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints

from platform_core.contracts.content import CertificateSummary, CleanInput, EnrollmentStatus
from platform_core.contracts.support import SupportTicket
from platform_core.core.rbac import Role
from platform_core.core.schemas.user import UserRead

Tag = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, pattern=r"^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$"
    ),
]
UserIds = Annotated[list[UUID], Field(min_length=1, max_length=500)]


class UserFilters(CleanInput):
    """The users list filters; also what a segment saves."""

    search: str = Field(default="", max_length=120)
    role: Role | None = None
    status: Literal["active", "inactive"] | None = None
    tag: Tag | None = None
    active_within_days: int | None = Field(default=None, ge=1, le=3650)
    # Includes accounts that have never been active.
    inactive_for_days: int | None = Field(default=None, ge=1, le=3650)


class UserListQuery(UserFilters):
    limit: int = Field(default=20, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class AdminUserRow(UserRead):
    last_active_at: datetime | None
    tags: list[str]


class UserPage(BaseModel):
    items: list[AdminUserRow]
    total: int


class CustomerProfile(AdminUserRow):
    has_password: bool


class CustomerEnrollment(BaseModel):
    course_id: UUID
    course_title: str
    status: EnrollmentStatus
    progress_pct: float
    completed_lessons: int
    total_lessons: int
    enrolled_at: datetime
    updated_at: datetime


class CustomerEntitlement(BaseModel):
    product_id: UUID
    kind: str
    active: bool
    granted_at: datetime
    expires_at: datetime | None


class StaffNote(BaseModel):
    id: UUID
    author_name: str
    body: str
    created_at: datetime


class CustomerRecord(BaseModel):
    user: CustomerProfile
    enrollments: list[CustomerEnrollment]
    entitlements: list[CustomerEntitlement]
    certificates: list[CertificateSummary]
    tickets: list[SupportTicket]
    notes: list[StaffNote]


class NoteInput(CleanInput):
    body: str = Field(min_length=1, max_length=5_000)


class BulkTagInput(BaseModel):
    user_ids: UserIds
    add: list[Tag] = Field(default_factory=list, max_length=20)
    remove: list[Tag] = Field(default_factory=list, max_length=20)


class BulkEnrolInput(BaseModel):
    user_ids: UserIds
    course_id: UUID


class SkippedUser(BaseModel):
    user_id: UUID
    reason: str


class BulkResult(BaseModel):
    updated: int
    skipped: list[SkippedUser]


class UserExport(BaseModel):
    csv: str


class SegmentInput(CleanInput):
    name: str = Field(min_length=1, max_length=80)
    filters: UserFilters


class Segment(BaseModel):
    id: UUID
    name: str
    filters: UserFilters
    user_count: int
    created_at: datetime


class ImportInput(BaseModel):
    """`csv` needs an `email` column; `name` and `tags` (`;`-separated) are optional."""

    csv: str = Field(min_length=1, max_length=200_000)
    course_id: UUID | None = None


class PasswordLink(BaseModel):
    url: str
    expires_at: datetime


class ImportRow(BaseModel):
    line: int
    email: str
    status: Literal["created", "existing", "error"]
    detail: str | None = None
    user_id: UUID | None = None
    # Only for accounts this import created; shown once.
    password_link: PasswordLink | None = None


class ImportResult(BaseModel):
    rows: list[ImportRow]
