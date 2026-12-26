from fastapi import APIRouter

from admin.routes import (
    analytics,
    audit,
    customers,
    leaderboards,
    reviews,
    seasons,
    users,
)
from platform_core.core.registry import register_subsystem

router = APIRouter()
router.include_router(audit.router)
router.include_router(customers.router)
router.include_router(analytics.router)
router.include_router(leaderboards.router)
router.include_router(reviews.router)
router.include_router(seasons.router)
router.include_router(users.router)

register_subsystem("admin", router)
