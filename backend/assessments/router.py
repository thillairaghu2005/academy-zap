from fastapi import APIRouter

from assessments import grading  # noqa: F401 - registers the graded-code hook
from assessments.routes import admin, assessment, attempt
from platform_core.core.registry import register_subsystem

router = APIRouter()
router.include_router(assessment.router)
router.include_router(attempt.router)
router.include_router(admin.router)

register_subsystem("assessments", router)
