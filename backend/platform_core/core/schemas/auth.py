"""Auth request/response contracts.

`LoginInput`/`RegisterInput` mirror `lib/contracts/session.ts` field-for-field. Request schemas
never accept server-assigned fields (`id`, `role`, `created_at`) — mass assignment is closed by
construction (fastapi-backend-sop.md §8.4).
"""

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from platform_core.core.schemas.user import UserRead


class LoginInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)


class RegisterInput(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=256)


class SetPasswordInput(BaseModel):
    token: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=8, max_length=256)


class ResetRequestInput(BaseModel):
    email: EmailStr


class VerifyEmailInput(BaseModel):
    token: str = Field(min_length=1, max_length=200)


class ChangePasswordInput(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=256)


class SessionInfo(BaseModel):
    id: str
    user_agent: str
    created_at: datetime
    last_seen_at: datetime
    current: bool


class TokenPair(BaseModel):
    access_token: str
    token_type: str = "bearer"


class SessionState(BaseModel):
    user: UserRead
    tokens: TokenPair
