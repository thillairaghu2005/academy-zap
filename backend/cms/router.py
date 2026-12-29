"""Site content: pages, media, blog, help and SEO."""

from fastapi import APIRouter

from platform_core.core.registry import register_subsystem

router = APIRouter()

register_subsystem("cms", router)
