"""Learning path contracts — mirror of the path types in `lib/contracts/learning-path.ts`."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, field_validator

from platform_core.contracts.content import CleanInput

PathDifficulty = Literal["Foundational", "Associate", "Professional"]
PathStatus = Literal["draft", "published"]
# CleanInput's NUL check does not look inside lists.
Skill = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=80, pattern=r"^[^\x00]*$"),
]


class PathCourse(BaseModel):
    id: UUID
    title: str
    level: str
    estimated_hours: float
    published: bool


class PathSummary(BaseModel):
    """What the public list shows. Counts and hours cover published courses only."""

    id: UUID
    title: str
    role: str
    summary: str
    category: str
    difficulty: PathDifficulty
    skills: list[str]
    course_count: int
    total_hours: float


class LearningPath(PathSummary):
    description: str
    credential_title: str
    status: PathStatus
    courses: list[PathCourse]  # in path order
    started: bool


class PathInput(CleanInput):
    title: str = Field(min_length=4, max_length=200)
    role: str = Field(min_length=2, max_length=120)
    summary: str = Field(default="", max_length=500)
    description: str = Field(default="", max_length=10_000)
    category: str = Field(min_length=1, max_length=80)
    difficulty: PathDifficulty
    credential_title: str = Field(default="", max_length=200)
    skills: list[Skill] = Field(default_factory=list, max_length=30)
    course_ids: list[UUID] = Field(default_factory=list, max_length=50)

    @field_validator("course_ids")
    @classmethod
    def _unique(cls, value: list[UUID]) -> list[UUID]:
        if len(set(value)) != len(value):
            raise ValueError("a course can appear only once")
        return value
