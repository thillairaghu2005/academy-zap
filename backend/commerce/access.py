"""Who may see paid content, and the only two ways that changes.

`has_access` is checked on every request, so revoking an entitlement (refund) takes effect
immediately. Only admins (and, from Phase 4, the signature-verified payment webhook) call
`grant`/`revoke`; no learner-facing route does.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from commerce.models import Entitlement
from platform_core.core.exceptions import PermissionDenied
from platform_core.core.models.user import User
from platform_core.core.rbac import STAFF_ROLES, Role


async def is_staff(session: AsyncSession, user_id: uuid.UUID) -> bool:
    user = await session.get(User, user_id)
    return user is not None and Role(user.role) in STAFF_ROLES


async def has_access(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    free: bool,
    product_id: uuid.UUID | None = None,
) -> bool:
    """Staff always; free items for anyone signed in; otherwise an active, unexpired
    entitlement: for `product_id` when given (courses), else any one (labs, problems)."""
    if free or await is_staff(session, user_id):
        return True
    query = select(Entitlement.product_id).where(
        Entitlement.user_id == user_id,
        Entitlement.active.is_(True),
        or_(Entitlement.expires_at.is_(None), Entitlement.expires_at > datetime.now(UTC)),
    )
    if product_id is not None:
        query = query.where(Entitlement.product_id == product_id)
    return await session.scalar(query.limit(1)) is not None


async def require_access(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    free: bool,
    product_id: uuid.UUID | None = None,
) -> None:
    if not await has_access(session, user_id, free=free, product_id=product_id):
        raise PermissionDenied("Purchase required to access this content.")


async def grant(
    session: AsyncSession,
    user_id: uuid.UUID,
    product_id: uuid.UUID,
    *,
    kind: str,
    expires_at: datetime | None = None,
    order_id: uuid.UUID | None = None,
) -> None:
    """Create or re-activate. The caller commits."""
    await session.merge(
        Entitlement(
            user_id=user_id,
            product_id=product_id,
            kind=kind,
            expires_at=expires_at,
            order_id=order_id,
            active=True,
        )
    )


async def revoke(session: AsyncSession, user_id: uuid.UUID, product_id: uuid.UUID) -> bool:
    """Deactivate, keeping the record. The caller commits."""
    row = await session.get(Entitlement, (user_id, product_id))
    if row is None or not row.active:
        return False
    row.active = False
    return True


async def has_grants(session: AsyncSession, product_id: uuid.UUID) -> bool:
    """Whether anyone holds, or has held, an entitlement to this product."""
    query = select(Entitlement.user_id).where(Entitlement.product_id == product_id)
    return await session.scalar(query.limit(1)) is not None
