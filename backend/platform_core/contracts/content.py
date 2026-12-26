"""Content Engine contracts (platform §4.1, §4.4) — Pydantic mirror of `lib/contracts/content.ts`,
field-for-field. The `ContentProvider` Protocol method shapes are locked by the doc; full
`Course`/`SignedManifest`/`Enrollment` field lists are the frontend's own logged, reasonable
decisions, reproduced here verbatim so backend and frontend never silently diverge.
"""

from datetime import datetime
from typing import Literal, Protocol
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

CourseLevel = Literal["beginner", "intermediate", "advanced"]
LessonKind = Literal["video", "article"]
CourseFormat = Literal["video", "interactive", "lab", "project", "judge"]
CareerTrack = Literal[
    "cyber_security",
    "web_development",
    "ai_ml",
    "cloud",
    "data_science",
    "game_dev",
    "interview_prep",
]
ContentStatus = Literal["draft", "in_review", "published"]
EnrollmentStatus = Literal["active", "completed"]


class CourseInstructor(BaseModel):
    id: UUID
    display_name: str
    title: str


class CourseLesson(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: UUID
    title: str
    kind: LessonKind
    duration_seconds: int
    position: int
    # `lib/contracts/content.ts` spells this camelCase (the one exception to that file's
    # otherwise-uniform snake_case) — kept as an alias so wire compatibility with the frontend
    # doesn't require the whole codebase to violate PEP 8 naming.
    is_preview: bool = Field(alias="isPreview")
    preview_body: str | None = None
    has_video: bool = False
    has_captions: bool = False


class CourseSection(BaseModel):
    id: UUID
    title: str
    position: int
    lessons: list[CourseLesson]


class Course(BaseModel):
    id: UUID
    title: str
    subtitle: str
    description: str
    category: str
    level: CourseLevel
    language: str
    status: ContentStatus
    submitted_by: UUID | None = None
    reviewed_by: UUID | None = None
    instructor: CourseInstructor
    rating: float
    review_count: int
    price_cents: int
    enrolled_count: int
    estimated_hours: float
    syllabus: list[CourseSection]
    created_at: datetime
    updated_at: datetime
    format: CourseFormat | None = None
    career_track: CareerTrack | None = None
    is_project_based: bool | None = None
    certificate_included: bool | None = None


class CourseSummary(BaseModel):
    """Lightweight card shape for catalog hits."""

    id: UUID
    title: str
    subtitle: str
    category: str
    level: CourseLevel
    rating: float
    review_count: int
    price_cents: int
    enrolled_count: int
    estimated_hours: float
    total_lessons: int
    instructor_name: str
    language: str
    format: CourseFormat
    career_track: CareerTrack
    is_project_based: bool
    certificate_included: bool


class SignedManifest(BaseModel):
    """Signed, short-TTL HLS URL (platform §2.3/§4.1). A fetch after `expires_at` must 403."""

    lesson_id: UUID
    user_id: UUID
    manifest_url: str
    expires_at: datetime
    signature: str
    captions_url: str | None


class Enrollment(BaseModel):
    course_id: UUID
    user_id: UUID
    status: EnrollmentStatus
    progress_pct: float
    last_lesson_id: UUID | None
    last_position_seconds: int
    enrolled_at: datetime
    updated_at: datetime


class MeilisearchCatalogResponse(BaseModel):
    """Mirrors the real Meilisearch JSON API field names verbatim."""

    hits: list[CourseSummary]
    query: str
    processingTimeMs: int  # noqa: N815 - verbatim Meilisearch field name
    limit: int
    offset: int
    estimatedTotalHits: int  # noqa: N815 - verbatim Meilisearch field name


# -- Studio (authoring) ------------------------------------------------------


class CleanInput(BaseModel):
    """Base for request bodies with free text."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @field_validator("*")
    @classmethod
    def _no_nul(cls, value: object) -> object:
        # Postgres text columns cannot hold NUL; without this it is a 500.
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("must not contain NUL characters")
        return value


class CourseInput(CleanInput):

    title: str = Field(min_length=3, max_length=200)
    subtitle: str = Field(default="", max_length=300)
    description: str = Field(default="", max_length=20_000)
    category: str = Field(min_length=1, max_length=80)
    level: CourseLevel
    language: str = Field(default="English", min_length=2, max_length=20)
    price_cents: int = Field(default=0, ge=0, le=100_000_000)
    estimated_hours: float = Field(default=0, ge=0, le=9999)
    format: CourseFormat | None = None
    career_track: CareerTrack | None = None
    is_project_based: bool = False
    certificate_included: bool = False


class LessonInput(CleanInput):
    """`id` omitted means a new lesson. Video duration and files are set by upload, not here."""

    id: UUID | None = None
    title: str = Field(min_length=1, max_length=200)
    kind: LessonKind
    is_preview: bool = False
    body: str | None = Field(default=None, max_length=200_000)


class SectionInput(CleanInput):

    id: UUID | None = None
    title: str = Field(min_length=1, max_length=200)
    lessons: list[LessonInput] = Field(default_factory=list, max_length=200)


class SyllabusInput(BaseModel):
    """The whole syllabus, in display order. Positions come from the list order."""

    model_config = ConfigDict(extra="forbid")

    sections: list[SectionInput] = Field(max_length=100)


UploadKind = Literal["video", "captions"]


class UploadRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: UploadKind
    content_type: str = Field(max_length=100)
    size_bytes: int = Field(gt=0)


class UploadTicket(BaseModel):
    """Presigned POST: send `fields` then the file (field name `file`) as multipart to `url`."""

    url: str
    fields: dict[str, str]
    key: str


class UploadConfirm(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: UploadKind
    key: str = Field(max_length=500)
    # Required for video: read from the file by the browser.
    duration_seconds: int | None = Field(default=None, ge=1, le=86_400)


class LessonMedia(BaseModel):
    has_video: bool
    has_captions: bool
    duration_seconds: int


class CertificateSummary(BaseModel):
    credential_id: str
    # None for an internship certificate; `course_title` is then the internship's name.
    course_id: UUID | None
    course_title: str
    issued_at: datetime
    status: str


class ContentProvider(Protocol):
    """Platform §4.1 — locked verbatim."""

    async def get_course(self, course_id: UUID) -> Course: ...

    async def get_playback_manifest(self, lesson_id: UUID, user_id: UUID) -> SignedManifest: ...
