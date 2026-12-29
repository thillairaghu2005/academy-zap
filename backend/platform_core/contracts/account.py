"""Account contracts — mirror of `lib/contracts/account.ts`."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

LearningFormat = Literal["watch", "read"]


class Onboarding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    goal: Literal[
        "cyber_security",
        "web_development",
        "ai_ml",
        "cloud",
        "data_science",
        "game_dev",
        "interview_prep",
    ]
    level: Literal["beginner", "intermediate", "advanced"]
    hours_per_week: int = Field(ge=1, le=60)
    format: LearningFormat


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    default_format: LearningFormat = "watch"
    playback_speed: float = Field(default=1.0, ge=0.5, le=2.0)
    captions: bool = False
    font_size: Literal["default", "large", "larger"] = "default"
    reduced_motion: bool = False


class Account(BaseModel):
    email: str
    email_verified: bool
    has_password: bool
    onboarding: Onboarding | None
    preferences: Preferences


class DeleteAccountInput(BaseModel):
    password: str | None = Field(default=None, max_length=256)
