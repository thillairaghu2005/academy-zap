"""Lesson video and captions in S3: upload tickets, upload confirmation, signed playback.

The browser uploads straight to S3 (presigned POST) and plays through a short-lived URL:
CloudFront when `CLOUDFRONT_DOMAIN` is set, otherwise an S3 presigned GET (MinIO locally).
"""

import asyncio
import re
import uuid
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Any

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from botocore.signers import CloudFrontSigner
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from sqlalchemy.ext.asyncio import AsyncSession

from content.models import Course, Lesson
from content.repositories.progress import ProgressRepository
from content.services.lesson import LessonService
from platform_core.contracts.content import (
    LessonMedia,
    SignedManifest,
    UploadConfirm,
    UploadKind,
    UploadRequest,
    UploadTicket,
)
from platform_core.core.config import settings
from platform_core.core.exceptions import ConflictError, ResourceNotFound, UnprocessableEntity

PLAYBACK_TTL_SECONDS = 15 * 60
UPLOAD_TTL_SECONDS = 60 * 60
MAX_CAPTIONS_BYTES = 2 * 1024**2
_FILE_TYPES: dict[UploadKind, tuple[str, str]] = {
    "video": ("video/mp4", "mp4"),
    "captions": ("text/vtt", "vtt"),
}


def _max_bytes(kind: UploadKind) -> int:
    return settings.MAX_VIDEO_BYTES if kind == "video" else MAX_CAPTIONS_BYTES


@lru_cache
def _s3() -> Any:
    # Empty settings become None: real AWS with the default credential chain.
    endpoint = settings.S3_ENDPOINT_URL or None
    return boto3.session.Session().client(
        "s3",
        region_name=settings.AWS_REGION,
        endpoint_url=endpoint,
        aws_access_key_id=settings.S3_ACCESS_KEY.get_secret_value() or None,
        aws_secret_access_key=settings.S3_SECRET_KEY.get_secret_value() or None,
        # MinIO needs path-style URLs; AWS wants virtual-hosted ones.
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path" if endpoint else "virtual"},
        ),
    )


async def _s3_call(method: str, **kwargs: Any) -> Any:
    """Every S3 request that goes over the network. In a thread: boto3 is blocking."""
    return await asyncio.to_thread(lambda: getattr(_s3(), method)(**kwargs))


async def _ensure_dev_bucket() -> None:
    """So local MinIO needs no setup step. Production buckets are provisioned, never created."""
    if settings.is_production or not settings.S3_ENDPOINT_URL:
        return
    try:
        await _s3_call("head_bucket", Bucket=settings.S3_BUCKET)
    except ClientError as exc:
        if exc.response["Error"]["Code"] != "404":
            raise
        await _s3_call("create_bucket", Bucket=settings.S3_BUCKET)


def _sign_url(key: str, expires_at: datetime) -> str:
    """Blocking: the default credential chain may go to the network. Call in a thread."""
    if not settings.CLOUDFRONT_DOMAIN:
        url: str = _s3().generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.S3_BUCKET, "Key": key},
            ExpiresIn=PLAYBACK_TTL_SECONDS,
        )
        return url
    private_key = serialization.load_pem_private_key(
        settings.CLOUDFRONT_PRIVATE_KEY.get_secret_value().encode(), password=None
    )
    assert isinstance(private_key, rsa.RSAPrivateKey), "CloudFront requires an RSA key"
    # CloudFront signed URLs are RSA SHA-1; that is the protocol, not a choice.
    signer = CloudFrontSigner(
        settings.CLOUDFRONT_KEY_ID,
        lambda message: private_key.sign(message, padding.PKCS1v15(), hashes.SHA1()),  # noqa: S303
    )
    signed: str = signer.generate_presigned_url(
        f"https://{settings.CLOUDFRONT_DOMAIN}/{key}", date_less_than=expires_at
    )
    return signed


async def presign_post(key: str, content_type: str, max_bytes: int) -> UploadTicket:
    """A browser upload ticket. S3 itself enforces the type and size."""
    await _ensure_dev_bucket()
    post = await asyncio.to_thread(
        lambda: _s3().generate_presigned_post(
            settings.S3_BUCKET,
            key,
            Fields={"Content-Type": content_type},
            Conditions=[
                {"Content-Type": content_type},
                ["content-length-range", 1, max_bytes],
            ],
            ExpiresIn=UPLOAD_TTL_SECONDS,
        )
    )
    return UploadTicket(url=post["url"], fields=post["fields"], key=key)


async def head_upload(key: str) -> dict[str, Any] | None:
    """The stored object's metadata, or None when nothing was uploaded."""
    try:
        head: dict[str, Any] = await _s3_call("head_object", Bucket=settings.S3_BUCKET, Key=key)
    except ClientError as exc:
        if exc.response["Error"]["Code"] != "404":
            raise
        return None
    return head


async def delete_object(key: str) -> None:
    await _s3_call("delete_object", Bucket=settings.S3_BUCKET, Key=key)


async def read_start(key: str, length: int) -> bytes:
    """The first bytes of an object, to check that a file is what its content type says."""
    found = await _s3_call(
        "get_object", Bucket=settings.S3_BUCKET, Key=key, Range=f"bytes=0-{length - 1}"
    )
    data: bytes = await asyncio.to_thread(found["Body"].read)
    return data


async def private_download_url(key: str, filename: str) -> str:
    """A short-lived link to a private file, always downloaded, never rendered."""
    safe = re.sub(r"[^A-Za-z0-9._ -]", "_", filename)[:120] or "file"
    url: str = await asyncio.to_thread(
        lambda: _s3().generate_presigned_url(
            "get_object",
            Params={
                "Bucket": settings.S3_BUCKET,
                "Key": key,
                "ResponseContentDisposition": f'attachment; filename="{safe}"',
            },
            ExpiresIn=PLAYBACK_TTL_SECONDS,
        )
    )
    return url


def _key_prefix(lesson_id: uuid.UUID, kind: UploadKind) -> str:
    return f"lessons/{lesson_id}/{kind}/"


class MediaService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def _draft_video_lesson(self, lesson_id: uuid.UUID) -> Lesson:
        found = await ProgressRepository(self._session).get_lesson_course(lesson_id)
        if found is None:
            raise ResourceNotFound("Lesson not found.")
        _, course = found
        # Hold the course row so a publish cannot commit between this check and the write,
        # then re-read: a syllabus save may have removed the lesson meanwhile.
        await self._session.get(Course, course.id, with_for_update=True, populate_existing=True)
        found = await ProgressRepository(self._session).get_lesson_course(lesson_id)
        if found is None:
            raise ResourceNotFound("Lesson not found.")
        lesson, course = found
        if course.status != "draft":
            raise ConflictError("Unpublish the course before changing its files.")
        if lesson.kind != "video":
            raise UnprocessableEntity("Only video lessons take files.")
        return lesson

    async def create_upload(self, lesson_id: uuid.UUID, data: UploadRequest) -> UploadTicket:
        await self._draft_video_lesson(lesson_id)
        content_type, extension = _FILE_TYPES[data.kind]
        if data.content_type != content_type:
            raise UnprocessableEntity(f"The {data.kind} file must be {content_type}.")
        if data.size_bytes > _max_bytes(data.kind):
            raise UnprocessableEntity(f"The {data.kind} file is too large.")

        key = f"{_key_prefix(lesson_id, data.kind)}{uuid.uuid4().hex}.{extension}"
        return await presign_post(key, content_type, _max_bytes(data.kind))

    async def confirm_upload(self, lesson_id: uuid.UUID, data: UploadConfirm) -> LessonMedia:
        lesson = await self._draft_video_lesson(lesson_id)
        content_type, extension = _FILE_TYPES[data.kind]
        # Exactly the shape `create_upload` issues for this lesson and kind.
        pattern = re.escape(_key_prefix(lesson_id, data.kind)) + rf"[0-9a-f]{{32}}\.{extension}"
        if not re.fullmatch(pattern, data.key):
            raise UnprocessableEntity("That file was not uploaded for this lesson.")
        if data.kind == "video" and data.duration_seconds is None:
            raise UnprocessableEntity("A video needs its duration.")
        head = await head_upload(data.key)
        if head is None:
            raise UnprocessableEntity("The file has not been uploaded.")
        if (
            head["ContentType"] != content_type
            or not 0 < head["ContentLength"] <= _max_bytes(data.kind)
        ):
            raise UnprocessableEntity("The uploaded file has the wrong type or size.")

        if data.kind == "video":
            lesson.video_key = data.key
            lesson.duration_seconds = data.duration_seconds or 0
        else:
            lesson.captions_key = data.key
        media = LessonMedia(
            has_video=lesson.video_key is not None,
            has_captions=lesson.captions_key is not None,
            duration_seconds=lesson.duration_seconds,
        )
        await self._session.commit()
        return media

    async def get_manifest(self, lesson_id: uuid.UUID, user_id: uuid.UUID) -> SignedManifest:
        lesson, _course = await LessonService(self._session).get_accessible_lesson(
            lesson_id, user_id
        )
        video_key, captions_key = lesson.video_key, lesson.captions_key
        if lesson.kind != "video" or video_key is None:
            raise ResourceNotFound("This lesson has no video.")
        expires_at = datetime.now(UTC) + timedelta(seconds=PLAYBACK_TTL_SECONDS)
        return SignedManifest(
            lesson_id=lesson_id,
            user_id=user_id,
            manifest_url=await asyncio.to_thread(_sign_url, video_key, expires_at),
            expires_at=expires_at,
            # The real signature is inside each URL; the contract field has nothing to add.
            signature="in-url",
            captions_url=(
                await asyncio.to_thread(_sign_url, captions_key, expires_at)
                if captions_key
                else None
            ),
        )
