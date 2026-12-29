"""Learning paths and curriculum."""

from fastapi import APIRouter

from platform_core.core.registry import register_subsystem

router = APIRouter()

register_subsystem("paths", router)
