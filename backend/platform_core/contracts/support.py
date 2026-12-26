"""Support contracts — mirror of `lib/contracts/support.ts`."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from platform_core.contracts.content import CleanInput

TicketCategory = Literal[
    "billing", "courses", "judge", "labs", "assessments", "account", "other"
]
TicketPriority = Literal["low", "medium", "high", "urgent"]
TicketStatus = Literal["open", "pending", "resolved", "closed"]
TicketAuthorRole = Literal["learner", "agent"]


class TicketMessage(BaseModel):
    id: UUID
    author_id: UUID
    author_name: str
    author_role: TicketAuthorRole
    body: str
    internal_note: bool
    created_at: datetime


class SupportTicket(BaseModel):
    id: str  # "tkt-1001"
    subject: str
    category: TicketCategory
    priority: TicketPriority
    status: TicketStatus
    created_by: UUID
    created_by_name: str
    assignee_id: UUID | None
    assignee_name: str | None
    messages: list[TicketMessage]
    created_at: datetime
    updated_at: datetime


class CreateTicketInput(CleanInput):
    subject: str = Field(min_length=3, max_length=200)
    category: TicketCategory
    priority: TicketPriority
    body: str = Field(min_length=10, max_length=10_000)


class ReplyInput(CleanInput):
    """The learner reply body: `internal_note` is rejected, not ignored."""

    body: str = Field(min_length=1, max_length=10_000)


class StaffReplyInput(ReplyInput):
    internal_note: bool = False


class TicketPatch(BaseModel):
    """Only the fields sent are changed; `assignee_id: null` unassigns."""

    model_config = ConfigDict(extra="forbid")

    status: TicketStatus | None = None
    assignee_id: UUID | None = None


class SupportAgent(BaseModel):
    id: UUID
    display_name: str
