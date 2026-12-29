"""The learner's onboarding answers and preferences. User ids are plain UUIDs (no
cross-subsystem foreign keys)."""

import uuid
from typing import Any

from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from platform_core.core.db.base import Base


class AccountProfile(Base):
    __tablename__ = "account_profile"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    onboarding: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    preferences: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
