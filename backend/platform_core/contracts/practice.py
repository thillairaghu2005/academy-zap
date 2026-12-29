"""Practice contracts: mentors, interview practice and profiles (`lib/contracts/practice.ts`)."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
# Rendered as links: web addresses only.
Url = Annotated[str, Field(max_length=300, pattern=r"^https?://\S+$")]
Handle = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$")]


class MentorInput(BaseModel):
    name: Name
    role: Line = ""
    company: Line = ""
    years_experience: int = Field(default=0, ge=0, le=80)
    bio: str = Field(default="", max_length=4000)
    skills: list[Tag] = Field(default=[], max_length=20)
    languages: list[Tag] = Field(default=[], max_length=10)
    office_hours: Line = ""
    published: bool = False


class Mentor(MentorInput):
    id: UUID


class InterviewInput(BaseModel):
    title: Name
    description: str = Field(default="", max_length=2000)
    duration_minutes: int = Field(ge=5, le=240)
    format: Line = ""
    questions: list[Annotated[str, Field(min_length=1, max_length=1000)]] = Field(
        default=[], max_length=50
    )
    published: bool = False


class Interview(InterviewInput):
    id: UUID


class ProfileLink(BaseModel):
    label: Tag
    url: Url


class ProfileInput(BaseModel):
    name: Name
    headline: Line = ""
    bio: str = Field(default="", max_length=2000)
    links: list[ProfileLink] = Field(default=[], max_length=5)
    skills: list[Tag] = Field(default=[], max_length=20)
    public: bool = False
    handle: Handle | None = None
    public_name: str = Field(default="", max_length=120)


class Profile(ProfileInput):
    email: str
    photo_url: str | None = None


class PhotoRequest(BaseModel):
    content_type: Literal["image/jpeg", "image/png", "image/webp"]
    size_bytes: int = Field(ge=1)


class PhotoConfirm(BaseModel):
    """`None` removes the photo."""

    key: str | None


class PublicCredential(BaseModel):
    """No verify id: the verify page shows the account name, not the chosen public one."""

    title: str
    issued_at: datetime


class SolvedProblem(BaseModel):
    id: UUID
    title: str
    difficulty: str


class PublicProfile(BaseModel):
    """Everything the public sees. Never add email or anything private here."""

    handle: str
    name: str
    credentials: list[PublicCredential]
    problems: list[SolvedProblem]
