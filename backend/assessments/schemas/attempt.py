import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from platform_core.contracts.assessments import (
    AssessmentAttempt,
    AssessmentAttemptSummary,
    GradeResult,
)


class SubmitAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_id: uuid.UUID
    option_index: int | None = Field(default=None, ge=0, le=100)
    text: str | None = Field(default=None, min_length=1, max_length=2000)
    source_code: str | None = Field(default=None, min_length=1, max_length=65536)
    time_spent_ms: int = Field(ge=0, le=86_400_000)

    @model_validator(mode="after")
    def _one_answer(self) -> "SubmitAnswer":
        if sum(v is not None for v in (self.option_index, self.text, self.source_code)) != 1:
            raise ValueError("Send exactly one of option_index, text or source_code.")
        return self


class TelemetryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: str = Field(pattern="^(tab_visibility|paste|focus_blur)$")
    detail: str = Field(min_length=1, max_length=500)
    occurred_at: datetime


class AssessmentResult(BaseModel):
    attempt_id: uuid.UUID
    assessment_id: uuid.UUID
    score: float
    total_score: float
    correct_count: int
    question_count: int
    time_taken_seconds: int
    max_combo: int
    integrity_flags: list[str]
    passed: bool
    status: str


__all__ = [
    "AssessmentAttempt",
    "AssessmentAttemptSummary",
    "AssessmentResult",
    "GradeResult",
    "SubmitAnswer",
    "TelemetryInput",
]
