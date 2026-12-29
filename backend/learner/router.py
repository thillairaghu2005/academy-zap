"""Learner pages: my learning, saved, notes, calendar, search."""

from fastapi import APIRouter

from platform_core.core.registry import register_subsystem

router = APIRouter()

register_subsystem("learner", router)
