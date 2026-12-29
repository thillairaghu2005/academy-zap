"""Account: password reset, email verification, onboarding, preferences, sessions, data."""

from fastapi import APIRouter

from platform_core.core.registry import register_subsystem

router = APIRouter()

register_subsystem("account", router)
