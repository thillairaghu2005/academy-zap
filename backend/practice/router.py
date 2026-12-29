"""Mentors, challenges, interviews and public profiles."""

from fastapi import APIRouter

from platform_core.core.registry import register_subsystem

router = APIRouter()

register_subsystem("practice", router)
