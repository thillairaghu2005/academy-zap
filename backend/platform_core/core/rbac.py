"""RBAC roles (docs/plans/phase-1-2.md, role matrix)."""

from enum import StrEnum


class Role(StrEnum):
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    AUTHOR = "author"
    INTERN = "intern"
    STUDENT = "student"


# Roles with elevated review-queue / moderation / audit-log read access (gamification §7.4,
# platform §8.1).
# Staff preview and review paid content without paying.
STAFF_ROLES = frozenset({Role.SUPER_ADMIN, Role.ADMIN, Role.AUTHOR})

ADMIN_ROLES = frozenset({Role.ADMIN, Role.SUPER_ADMIN})
