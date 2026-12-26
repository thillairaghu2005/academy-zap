from fastapi import APIRouter

from content.routes import course, media, studio
from platform_core.core.registry import register_subsystem

router = APIRouter()
router.include_router(course.router)
router.include_router(media.router)
router.include_router(studio.router)

register_subsystem("content", router)
