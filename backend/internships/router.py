"""Internships: programs and applications, the intern workspace, and completion."""

from fastapi import APIRouter

from internships import learner, staff
from platform_core.core.registry import register_subsystem

router = APIRouter()
router.include_router(learner.router)
router.include_router(staff.router)

register_subsystem("internships", router)
