"""Lesson Q&A. Reading and posting need the same access as the lesson itself."""

import uuid

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from commerce.access import is_staff
from content.models import LessonReply, LessonThread, LessonVote
from content.services.lesson import LessonService
from platform_core.contracts.content import Reply, ReplyInput, Thread, ThreadInput
from platform_core.core.exceptions import ResourceNotFound
from platform_core.core.services.audit_log import AuditLogService
from platform_core.core.services.identity import IdentityService


class DiscussionService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def _check_access(self, lesson_id: uuid.UUID, user_id: uuid.UUID) -> None:
        await LessonService(self._session).get_accessible_lesson(lesson_id, user_id)

    async def _thread(self, thread_id: uuid.UUID, user_id: uuid.UUID) -> LessonThread:
        thread = await self._session.get(LessonThread, thread_id)
        if thread is None:
            raise ResourceNotFound("Question not found.")
        await self._check_access(thread.lesson_id, user_id)
        return thread

    async def threads(self, lesson_id: uuid.UUID, user_id: uuid.UUID) -> list[Thread]:
        await self._check_access(lesson_id, user_id)
        # ponytail: the newest 100, authors looked up one by one; paginate when a lesson is busy.
        threads = (
            await self._session.scalars(
                select(LessonThread)
                .where(LessonThread.lesson_id == lesson_id)
                .order_by(LessonThread.created_at.desc(), LessonThread.id)
                .limit(100)
            )
        ).all()
        ids = [t.id for t in threads]
        replies = (
            await self._session.scalars(
                select(LessonReply)
                .where(LessonReply.thread_id.in_(ids))
                .order_by(LessonReply.created_at, LessonReply.id)
            )
        ).all()
        votes = await self._session.execute(
            select(
                func.coalesce(LessonVote.reply_id, LessonVote.thread_id),
                func.count(),
                func.bool_or(LessonVote.user_id == user_id),
            )
            .where(LessonVote.thread_id.in_(ids))
            .group_by(func.coalesce(LessonVote.reply_id, LessonVote.thread_id))
        )
        tally = {target: (count, mine) for target, count, mine in votes.tuples()}

        identity = IdentityService(self._session)
        authors: dict[uuid.UUID, tuple[str, bool]] = {}
        posts: list[LessonThread | LessonReply] = [*threads, *replies]
        for row in posts:
            if row.user_id not in authors:
                found = await identity.get_public_identity(row.user_id)
                authors[row.user_id] = (
                    found.display_name if found else "",
                    await is_staff(self._session, row.user_id),
                )

        def post(row: LessonThread | LessonReply) -> Reply:
            name, instructor = authors[row.user_id]
            count, voted = tally.get(row.id, (0, False))
            return Reply(
                id=row.id,
                author_name=name,
                instructor=instructor,
                body=row.body,
                created_at=row.created_at,
                upvotes=count,
                voted=voted,
            )

        out = []
        for thread in threads:
            answers = [post(r) for r in replies if r.thread_id == thread.id]
            out.append(
                Thread(
                    **post(thread).model_dump(),
                    title=thread.title,
                    instructor_answered=any(a.instructor for a in answers),
                    replies=answers,
                )
            )
        return out

    async def ask(self, lesson_id: uuid.UUID, user_id: uuid.UUID, data: ThreadInput) -> None:
        await self._check_access(lesson_id, user_id)
        self._session.add(LessonThread(lesson_id=lesson_id, user_id=user_id, **data.model_dump()))
        await self._session.commit()

    async def reply(self, thread_id: uuid.UUID, user_id: uuid.UUID, data: ReplyInput) -> None:
        await self._thread(thread_id, user_id)
        self._session.add(LessonReply(thread_id=thread_id, user_id=user_id, body=data.body))
        await self._session.commit()

    async def vote(
        self, user_id: uuid.UUID, thread_id: uuid.UUID, reply_id: uuid.UUID | None, on: bool
    ) -> None:
        await self._thread(thread_id, user_id)
        key = {"user_id": user_id, "thread_id": thread_id, "reply_id": reply_id}
        if on:
            await self._session.execute(
                insert(LessonVote).values(**key).on_conflict_do_nothing()
            )
        else:
            await self._session.execute(
                delete(LessonVote).where(
                    LessonVote.user_id == user_id,
                    LessonVote.thread_id == thread_id,
                    LessonVote.reply_id.is_not_distinct_from(reply_id),
                )
            )
        await self._session.commit()

    async def vote_reply(self, user_id: uuid.UUID, reply_id: uuid.UUID, on: bool) -> None:
        reply = await self._session.get(LessonReply, reply_id)
        if reply is None:
            raise ResourceNotFound("Reply not found.")
        await self.vote(user_id, reply.thread_id, reply_id, on)

    async def remove(
        self, model: type[LessonThread] | type[LessonReply], row_id: uuid.UUID, actor: uuid.UUID
    ) -> None:
        """Staff only (route guard). Replies and votes go with their thread."""
        row = await self._session.get(model, row_id)
        if row is None:
            raise ResourceNotFound("Post not found.")
        await self._session.delete(row)
        await AuditLogService(self._session).record(
            actor_user_id=actor,
            action=f"{model.__tablename__}.delete",
            resource_type=model.__tablename__,
            resource_id=str(row_id),
        )
