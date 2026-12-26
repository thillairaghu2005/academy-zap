"""`GET /me/certificates`: the current user's course certificates. Issued only by the event
pipeline (`BadgeEvaluator.issue_certificate`); each one verifies at `/verify/{credential_id}`.
"""

import uuid

from fastapi import APIRouter
from sqlalchemy.ext.asyncio import AsyncSession

from gamification.repositories.badges import CredentialRepository
from platform_core.contracts.content import CertificateSummary
from platform_core.core.deps import CurrentUser, DbSession

router = APIRouter(tags=["gamification"])


async def certificate_summaries(
    session: AsyncSession, user_id: uuid.UUID
) -> list[CertificateSummary]:
    return [
        CertificateSummary(
            credential_id=credential.public_id,
            course_id=uuid.UUID(credential.badge_id.removeprefix("course:")),
            # The title that was signed, so a later rename never disagrees with /verify.
            course_title=credential.claim["credentialSubject"]["name"],
            issued_at=credential.issued_at,
            status=credential.status,
        )
        for credential in await CredentialRepository(session).list_certificates(user_id)
    ]


@router.get("/me/certificates", response_model=list[CertificateSummary])
async def get_my_certificates(
    session: DbSession, current_user: CurrentUser
) -> list[CertificateSummary]:
    return await certificate_summaries(session, current_user.id)
