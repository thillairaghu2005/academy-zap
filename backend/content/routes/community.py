"""Quiz submission, course reviews and lesson Q&A."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, Response

from content.models import LessonReply, LessonThread
from content.services.discussion import DiscussionService
from content.services.quiz import QuizService
from content.services.reviews import ReviewService
from platform_core.contracts.content import (
    QuizResult,
    QuizSubmission,
    ReplyInput,
    Review,
    ReviewHidden,
    ReviewInput,
    ReviewPage,
    Thread,
    ThreadInput,
)
from platform_core.core.deps import CurrentUser, DbSession, RedisClient, require_role
from platform_core.core.models.user import User
from platform_core.core.rate_limiting import AuthenticatedRateLimiter
from platform_core.core.rbac import STAFF_ROLES

router = APIRouter(tags=["content"])

StaffUser = Annotated[User, require_role(*STAFF_ROLES)]

_limiter = AuthenticatedRateLimiter(times=20, seconds=60)


async def _write_limit(request: Request, response: Response, user: CurrentUser) -> None:
    await _limiter.check_user(request, response, user)


LIMITED = [Depends(_write_limit)]


@router.post("/lessons/{lesson_id}/quiz", response_model=QuizResult, dependencies=LIMITED)
async def submit_quiz(
    lesson_id: uuid.UUID,
    data: QuizSubmission,
    session: DbSession,
    redis: RedisClient,
    user: CurrentUser,
) -> QuizResult:
    return await QuizService(session, redis).submit(lesson_id, user.id, data)


@router.get("/courses/{course_id}/reviews", response_model=ReviewPage)
async def list_reviews(
    course_id: uuid.UUID,
    session: DbSession,
    user: CurrentUser,
    offset: int = Query(0, ge=0, le=1_000_000),
    limit: int = Query(5, ge=1, le=50),
) -> ReviewPage:
    return await ReviewService(session).page(course_id, user.id, offset, limit)


@router.put("/courses/{course_id}/reviews/mine", response_model=Review, dependencies=LIMITED)
async def save_review(
    course_id: uuid.UUID, data: ReviewInput, session: DbSession, user: CurrentUser
) -> Review:
    return await ReviewService(session).save(course_id, user.id, data)


@router.put("/studio/reviews/{review_id}/hidden", response_model=Review)
async def hide_review(
    review_id: uuid.UUID, data: ReviewHidden, session: DbSession, staff: StaffUser
) -> Review:
    return await ReviewService(session).set_hidden(review_id, data.hidden, staff.id)


@router.get("/lessons/{lesson_id}/threads", response_model=list[Thread])
async def list_threads(
    lesson_id: uuid.UUID, session: DbSession, user: CurrentUser
) -> list[Thread]:
    return await DiscussionService(session).threads(lesson_id, user.id)


@router.post("/lessons/{lesson_id}/threads", status_code=204, dependencies=LIMITED)
async def ask(
    lesson_id: uuid.UUID, data: ThreadInput, session: DbSession, user: CurrentUser
) -> None:
    await DiscussionService(session).ask(lesson_id, user.id, data)


@router.post("/threads/{thread_id}/replies", status_code=204, dependencies=LIMITED)
async def reply(
    thread_id: uuid.UUID, data: ReplyInput, session: DbSession, user: CurrentUser
) -> None:
    await DiscussionService(session).reply(thread_id, user.id, data)


@router.put("/threads/{thread_id}/vote", status_code=204)
async def vote_thread(thread_id: uuid.UUID, session: DbSession, user: CurrentUser) -> None:
    await DiscussionService(session).vote(user.id, thread_id, None, True)


@router.delete("/threads/{thread_id}/vote", status_code=204)
async def unvote_thread(thread_id: uuid.UUID, session: DbSession, user: CurrentUser) -> None:
    await DiscussionService(session).vote(user.id, thread_id, None, False)


@router.put("/replies/{reply_id}/vote", status_code=204)
async def vote_reply(reply_id: uuid.UUID, session: DbSession, user: CurrentUser) -> None:
    await DiscussionService(session).vote_reply(user.id, reply_id, True)


@router.delete("/replies/{reply_id}/vote", status_code=204)
async def unvote_reply(reply_id: uuid.UUID, session: DbSession, user: CurrentUser) -> None:
    await DiscussionService(session).vote_reply(user.id, reply_id, False)


@router.delete("/studio/threads/{thread_id}", status_code=204)
async def delete_thread(thread_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    await DiscussionService(session).remove(LessonThread, thread_id, staff.id)


@router.delete("/studio/replies/{reply_id}", status_code=204)
async def delete_reply(reply_id: uuid.UUID, session: DbSession, staff: StaffUser) -> None:
    await DiscussionService(session).remove(LessonReply, reply_id, staff.id)
