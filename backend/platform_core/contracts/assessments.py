"""Assessment Engine contracts (platform §2.6, §4.1; gamification §7.6) — mirrors
`lib/contracts/assessment.ts`.

Grading is deterministic, never AI: exact/fuzzy-match for MCQ/short-answer, code questions
delegate to the Judge Engine (one grading truth). The combo the client sees is always a preview
— the server is the only thing that can turn it into real XP.
"""

from datetime import datetime
from typing import Annotated, Literal, Protocol
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from platform_core.events.schema import AssessmentSubmittedEvent as AssessmentSubmittedEvent

QuestionType = Literal["mcq", "short_answer", "code"]
QuestionDifficulty = Literal["easy", "medium", "hard"]
# "pending": submitted, waiting for code or manual grading.
AttemptStatus = Literal["in_progress", "pending", "submitted", "expired", "abandoned"]
TelemetryType = Literal["tab_visibility", "paste", "focus_blur"]


class AssessmentQuestion(BaseModel):
    id: UUID
    type: QuestionType
    difficulty: QuestionDifficulty
    prompt: str
    options: list[str] | None = None
    accepted_answers: list[str] | None = None
    starter_code: str | None = None
    reference_solution: str | None = None
    domain: str = ""


class Assessment(BaseModel):
    id: UUID
    slug: str
    title: str
    category: str
    description: str
    version: int
    estimated_minutes: int
    attempts_allowed: int
    passing_percent: float
    questions: list[AssessmentQuestion]


class McqAnswer(BaseModel):
    option_index: int


class ShortAnswerAnswer(BaseModel):
    text: str


class CodeAnswer(BaseModel):
    source_code: str


AssessmentAnswer = Annotated[
    McqAnswer | ShortAnswerAnswer | CodeAnswer, Field(union_mode="left_to_right")
]


class AssessmentSubmission(BaseModel):
    attempt_id: UUID
    question_id: UUID
    user_id: UUID
    type: QuestionType
    answer: AssessmentAnswer
    time_spent_ms: int


class ComboState(BaseModel):
    """Server-derived combo view — the client only previews it (§7.6)."""

    count: int
    multiplier: float
    best: int


class GradeResult(BaseModel):
    attempt_id: UUID
    question_id: UUID
    correct: bool | None
    score: float
    feedback: str
    combo: ComboState


class AttemptAnswer(BaseModel):
    question_id: UUID
    correct: bool | None
    score: float
    submitted_at: datetime


class AssessmentAttempt(BaseModel):
    attempt_id: UUID
    assessment_id: UUID
    user_id: UUID
    status: AttemptStatus
    attempt_number: int
    started_at: datetime
    expires_at: datetime
    answers: list[AttemptAnswer]
    score: float
    integrity_flags: list[str]
    submitted_at: datetime | None
    total_score: float = 0
    passed: bool = False


class AssessmentAttemptSummary(BaseModel):
    attempt_id: UUID
    attempt_number: int
    status: AttemptStatus
    score: float
    passed: bool
    correct_count: int
    question_count: int
    max_combo: int
    submitted_at: datetime | None


class TelemetryEvent(BaseModel):
    attempt_id: UUID
    type: TelemetryType
    detail: str
    occurred_at: datetime


class ResultQuestion(BaseModel):
    """One question of a submitted attempt. Never carries accepted answers or test cases."""

    question_id: UUID
    type: QuestionType
    prompt: str
    domain: str
    your_answer: str
    correct: bool | None
    score: float
    points: float
    explanation: str
    verdict: str | None = None
    tests_passed: int | None = None
    tests_total: int | None = None


class DomainScore(BaseModel):
    domain: str
    score: float
    total: float
    pending: int


class AttemptResult(BaseModel):
    attempt_id: UUID
    assessment_id: UUID
    title: str
    status: AttemptStatus
    attempt_number: int
    attempts_used: int
    attempts_allowed: int
    passing_percent: float
    score: float
    total_score: float
    passed: bool
    domains: list[DomainScore]
    questions: list[ResultQuestion]


class QuestionInput(BaseModel):
    id: UUID | None = None
    type: QuestionType
    difficulty: QuestionDifficulty
    prompt: str = Field(min_length=1, max_length=4000)
    domain: str = Field(default="", max_length=80)
    explanation: str = Field(default="", max_length=4000)
    options: list[Annotated[str, Field(min_length=1, max_length=500)]] = Field(
        default_factory=list, max_length=8
    )
    correct_option: int | None = Field(default=None, ge=0)
    accepted_answers: list[Annotated[str, Field(min_length=1, max_length=500)]] = Field(
        default_factory=list, max_length=20
    )
    problem_id: UUID | None = None
    starter_code: str = Field(default="", max_length=65536)

    @model_validator(mode="after")
    def _complete_for_its_type(self) -> "QuestionInput":
        if self.type == "mcq" and (
            len(self.options) < 2
            or self.correct_option is None
            or self.correct_option >= len(self.options)
        ):
            raise ValueError("Multiple choice needs two or more options and a correct one.")
        if self.type == "short_answer" and not self.accepted_answers:
            raise ValueError("Add at least one accepted answer.")
        if self.type == "code" and self.problem_id is None:
            raise ValueError("Pick the judge problem that grades this question.")
        return self


class AssessmentInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=4000)
    course_id: UUID | None
    estimated_minutes: int = Field(ge=1, le=600)
    attempts_allowed: int = Field(ge=1, le=20)
    passing_percent: float = Field(ge=1, le=100)
    questions: list[QuestionInput] = Field(max_length=100)


class AdminAssessment(AssessmentInput):
    id: UUID
    slug: str
    status: str


class PendingReview(BaseModel):
    attempt_id: UUID
    question_id: UUID
    assessment_title: str
    learner_name: str
    type: QuestionType
    prompt: str
    answer: str
    accepted_answers: list[str]
    submitted_at: datetime


class ReviewDecision(BaseModel):
    correct: bool


class AssessmentEngine(Protocol):
    """Platform §4.1 — locked verbatim."""

    async def submit_answer(self, submission: AssessmentSubmission) -> GradeResult: ...
