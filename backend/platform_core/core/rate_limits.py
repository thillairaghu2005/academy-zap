"""Named rate limits (fastapi-backend-sop.md §9.1) — routes reference these, never inline values."""

from dataclasses import dataclass


@dataclass(frozen=True)
class RateLimit:
    times: int
    seconds: int


# Login, register, refresh, password reset — the credential-stuffing / brute-force targets.
AUTH_RATE_LIMIT = RateLimit(times=5, seconds=60)

# Every page reload refreshes the access token, so this is far looser than login.
REFRESH_RATE_LIMIT = RateLimit(times=60, seconds=60)

# Login attempts against one email address, whatever the source IP.
LOGIN_PER_EMAIL_LIMIT = RateLimit(times=10, seconds=900)

# General authenticated traffic.
PUBLIC_RATE_LIMIT = RateLimit(times=60, seconds=60)

# The single most abusable route on the platform (platform §2.2) once B5 lands.
JUDGE_SUBMIT_RATE_LIMIT = RateLimit(times=10, seconds=60)

# Notebook cell execution (B6): sandbox spin-ups are expensive, so the execute route is
# rate-limited per authenticated user, mirroring judge's submit route.
LABS_EXECUTE_RATE_LIMIT = RateLimit(times=20, seconds=60)
