"""Internship contracts — mirror of `lib/contracts/internships.ts`."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    model_validator,
)

from platform_core.contracts.content import CleanInput

_http = TypeAdapter(HttpUrl)


def _check_url(value: str) -> str:
    _http.validate_python(value)
    return value


Url = Annotated[str, StringConstraints(max_length=500), AfterValidator(_check_url)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Long = Annotated[str, StringConstraints(strip_whitespace=True, max_length=10_000)]
Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5_000)]

ProgramStatus = Literal["draft", "open", "closed"]
Stage = Literal["applied", "shortlisted", "interview", "offer", "accepted", "rejected"]
# `accepted` is only ever set by the applicant.
StaffStage = Literal["applied", "shortlisted", "interview", "offer", "rejected"]
Priority = Literal["low", "medium", "high"]
TaskStatus = Literal["todo", "in_progress", "in_review", "done"]
SubmissionKind = Literal["repo", "file", "url", "writeup"]
Decision = Literal["approved", "changes_requested"]
ResourceKind = Literal["doc", "file", "link", "recording", "course", "announcement"]
EvaluationKind = Literal["midterm", "final", "self"]


class Person(BaseModel):
    id: UUID
    display_name: str


class Applicant(Person):
    email: str


class CourseRef(BaseModel):
    id: UUID
    title: str


class Criterion(CleanInput):
    name: Title
    max: int = Field(ge=1, le=100)


class Score(CleanInput):
    name: Title
    score: float = Field(ge=0, le=100)


class Link(CleanInput):
    title: Title
    url: Url


class FileRequest(CleanInput):
    content_type: str = Field(max_length=100)
    size_bytes: int = Field(ge=1)


class DownloadLink(BaseModel):
    url: str


# --- Programs ---------------------------------------------------------------------------------


class ProgramInput(CleanInput):
    title: Title
    role: Title
    summary: Short = ""
    description: Long = ""
    weekly_hours: int = Field(default=20, ge=1, le=80)
    starts_on: date
    ends_on: date
    apply_by: date | None = None
    seats: int = Field(ge=1, le=1000)
    # None means unpaid. Display text only; no money moves.
    stipend: Title | None = None
    skills: list[Title] = Field(default_factory=list, max_length=30)
    milestones: list[Title] = Field(default_factory=list, max_length=30)
    mentor_ids: list[UUID] = Field(default_factory=list, max_length=20)
    course_ids: list[UUID] = Field(default_factory=list, max_length=20)
    screening_problem_id: UUID | None = None
    screening_brief: Long = ""
    status: ProgramStatus = "draft"
    rubric: list[Criterion] = Field(default_factory=list, max_length=20)
    min_checkins: int = Field(default=0, ge=0, le=104)
    min_final_score: int = Field(default=60, ge=0, le=100)

    @model_validator(mode="after")
    def _consistent(self) -> "ProgramInput":
        if self.ends_on < self.starts_on:
            raise ValueError("The end date is before the start date.")
        if len({c.name for c in self.rubric}) != len(self.rubric):
            raise ValueError("Rubric criteria need different names.")
        return self


class Program(ProgramInput):
    id: UUID
    applicant_count: int
    intern_count: int


class Screening(BaseModel):
    problem_id: UUID
    title: str
    brief: str


class PublicProgram(BaseModel):
    id: UUID
    title: str
    role: str
    summary: str
    description: str
    weekly_hours: int
    starts_on: date
    ends_on: date
    apply_by: date | None
    seats: int
    seats_left: int
    stipend: str | None
    skills: list[str]
    milestones: list[str]
    courses: list[CourseRef]
    screening: Screening | None
    accepting: bool


class DuplicateInput(CleanInput):
    title: Title
    starts_on: date
    ends_on: date


# --- Applications ------------------------------------------------------------------------------


class ApplyInput(CleanInput):
    resume_key: str = Field(max_length=200)
    links: list[Url] = Field(default_factory=list, max_length=5)
    note: Long = ""


class MyApplication(BaseModel):
    id: UUID
    program_id: UUID
    program_title: str
    role: str
    starts_on: date
    stage: Stage
    links: list[str]
    note: str
    screening_problem_id: UUID | None
    screening_score: float | None
    next_step: str
    next_step_at: datetime | None
    applied_at: datetime
    updated_at: datetime


class StaffNoteEntry(BaseModel):
    author_name: str
    body: str
    created_at: datetime


class StaffApplication(MyApplication):
    applicant: Applicant
    rating: int | None
    group: str
    notes: list[StaffNoteEntry]


class ApplicationPatch(CleanInput):
    stage: StaffStage | None = None
    rating: int | None = Field(default=None, ge=1, le=5)
    next_step: Short | None = None
    next_step_at: datetime | None = None
    group: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] | None = None


class BulkStage(CleanInput):
    application_ids: list[UUID] = Field(min_length=1, max_length=500)
    stage: StaffStage


class BulkMoved(BaseModel):
    updated: int
    skipped: int


class NoteInput(CleanInput):
    body: Body


# --- Tasks -------------------------------------------------------------------------------------


class TemplateInput(CleanInput):
    title: Title
    brief: Long = ""
    acceptance: list[Short] = Field(default_factory=list, max_length=30)
    priority: Priority = "medium"
    week: int = Field(default=1, ge=1, le=104)
    milestone: Short = ""
    due_offset_days: int = Field(default=7, ge=0, le=730)
    required: bool = True
    problem_id: UUID | None = None
    rubric: list[Criterion] = Field(default_factory=list, max_length=20)
    links: list[Link] = Field(default_factory=list, max_length=20)


class Template(TemplateInput):
    id: UUID
    assigned_count: int


class AssignInput(CleanInput):
    template_ids: list[UUID] = Field(min_length=1, max_length=100)
    application_ids: list[UUID] = Field(default_factory=list, max_length=500)
    group: str = Field(default="", max_length=40)
    cohort: bool = False
    # Due dates count from here; the program start when omitted.
    start_on: date | None = None

    @model_validator(mode="after")
    def _one_target(self) -> "AssignInput":
        if sum((bool(self.application_ids), bool(self.group), self.cohort)) != 1:
            raise ValueError("Choose interns, one group, or the whole cohort.")
        return self


class AssignResult(BaseModel):
    assigned: int
    skipped: int


class Task(BaseModel):
    id: UUID
    title: str
    priority: Priority
    week: int
    milestone: str
    due_on: date
    required: bool
    status: TaskStatus
    overdue: bool
    changes_requested: bool


class AutoCheck(BaseModel):
    passed: bool
    best_score: float | None


class SubmissionInput(CleanInput):
    kind: SubmissionKind
    url: Url | None = None
    text: Long = ""
    file_key: str | None = Field(default=None, max_length=200)
    file_name: Title | None = None

    @model_validator(mode="after")
    def _has_content(self) -> "SubmissionInput":
        missing = {
            "repo": not self.url,
            "url": not self.url,
            "writeup": not self.text,
            "file": not (self.file_key and self.file_name),
        }[self.kind]
        if missing:
            raise ValueError(f"A {self.kind} submission is missing its content.")
        return self


class Submission(BaseModel):
    id: UUID
    kind: SubmissionKind
    url: str | None
    text: str
    file_name: str | None
    decision: Decision | None
    feedback: str
    scores: list[Score]
    reviewer_name: str | None
    created_at: datetime
    reviewed_at: datetime | None


class TaskDetail(Task):
    brief: str
    acceptance: list[str]
    rubric: list[Criterion]
    links: list[Link]
    problem_id: UUID | None
    auto_check: AutoCheck | None
    submissions: list[Submission]


class TaskMove(CleanInput):
    status: Literal["todo", "in_progress"]


class ReviewItem(BaseModel):
    program_id: UUID
    program_title: str
    application_id: UUID
    intern_name: str
    task: TaskDetail


class ReviewInput(CleanInput):
    decision: Decision
    feedback: Long = ""
    scores: list[Score] = Field(default_factory=list, max_length=20)


# --- Resources ---------------------------------------------------------------------------------


class ResourceInput(CleanInput):
    title: Title
    kind: ResourceKind
    body: Long = ""
    url: Url | None = None
    file_key: str | None = Field(default=None, max_length=200)
    file_name: Title | None = None
    course_id: UUID | None = None
    week: int = Field(default=1, ge=1, le=104)
    pinned: bool = False
    # Hidden from interns until the program reaches this week.
    visible_from_week: int | None = Field(default=None, ge=1, le=104)
    published: bool = True
    # Neither set: the whole cohort.
    application_id: UUID | None = None
    group: str = Field(default="", max_length=40)


class Resource(BaseModel):
    id: UUID
    title: str
    kind: ResourceKind
    body: str
    url: str | None
    file_name: str | None
    course_id: UUID | None
    week: int
    pinned: bool
    visible_from_week: int | None
    published: bool
    application_id: UUID | None
    group: str
    created_at: datetime


# --- Check-ins and evaluations -----------------------------------------------------------------


class CheckinInput(CleanInput):
    done: Body
    next: Body
    blockers: Long = ""


class Reply(BaseModel):
    author_name: str
    staff: bool
    body: str
    created_at: datetime


class Checkin(BaseModel):
    id: UUID
    week: int
    done: str
    next: str
    blockers: str
    created_at: datetime
    replies: list[Reply]


class EvaluationInput(CleanInput):
    scores: list[Score] = Field(min_length=1, max_length=20)
    comment: Long = ""


class CriterionScore(BaseModel):
    name: str
    score: float
    max: int


class Evaluation(BaseModel):
    kind: EvaluationKind
    scores: list[CriterionScore]
    comment: str
    score_pct: float
    author_name: str
    updated_at: datetime


class Evaluations(BaseModel):
    rubric: list[Criterion]
    items: list[Evaluation]


# --- Progress and completion -------------------------------------------------------------------


class Requirement(BaseModel):
    key: Literal["tasks", "checkins", "final", "courses"]
    label: str
    met: bool
    detail: str


class Certificate(BaseModel):
    credential_id: str
    issued_at: datetime
    status: str


class Completion(BaseModel):
    complete: bool
    requirements: list[Requirement]
    certificate: Certificate | None
    # What the completion letter prints.
    intern_name: str
    program_title: str
    role: str
    starts_on: date
    ends_on: date
    final_score: float | None


class Progress(BaseModel):
    tasks_total: int
    tasks_done: int
    percent: int
    overdue: int
    checkins: int
    last_checkin_at: datetime | None
    at_risk: bool


class Placement(BaseModel):
    """One program the signed-in user is an intern of."""

    program_id: UUID
    application_id: UUID
    title: str
    role: str
    starts_on: date
    ends_on: date


class Workspace(Placement):
    weekly_hours: int
    milestones: list[str]
    week: int
    mentors: list[Person]
    progress: Progress
    tasks: list[Task]
    announcements: list[Resource]


class InternRow(BaseModel):
    application_id: UUID
    intern: Applicant
    group: str
    progress: Progress
    final_score: float | None
    certificate_id: str | None


class InternDetail(InternRow):
    program_id: UUID
    tasks: list[TaskDetail]
    checkins: list[Checkin]
    evaluations: Evaluations
    completion: Completion
