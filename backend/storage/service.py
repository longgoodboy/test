from __future__ import annotations

from io import BytesIO
import json
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, status
from minio import Minio
from minio.error import S3Error
from urllib3.exceptions import HTTPError

from backend.core.config import ROOT_DIR, settings

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}

_client: Minio | None = None
_bucket_ready = False
LOCAL_MEDIA_ROOT = ROOT_DIR / "backend" / "media"


def _storage_unavailable(detail_message: str, code: str = "storage_unavailable") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={"message": detail_message, "code": code},
    )


def _storage_client() -> Minio:
    global _client
    if not settings.storage_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"message": "Object storage is not configured."},
        )
    if _client is None:
        _client = Minio(
            settings.storage_endpoint,
            access_key=settings.storage_access_key,
            secret_key=settings.storage_secret_key,
            secure=settings.storage_secure,
        )
    return _client


def _ensure_bucket() -> None:
    global _bucket_ready
    if _bucket_ready:
        return
    client = _storage_client()
    bucket = settings.storage_bucket
    try:
        if not client.bucket_exists(bucket):
            client.make_bucket(bucket)
        policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Principal": {"AWS": ["*"]},
                    "Action": ["s3:GetObject"],
                    "Resource": [f"arn:aws:s3:::{bucket}/*"],
                },
            ],
        }
        client.set_bucket_policy(bucket, json.dumps(policy))
    except S3Error as exc:
        raise _storage_unavailable("Object storage is not ready.", exc.code) from exc
    except (OSError, HTTPError) as exc:
        raise _storage_unavailable("Object storage is offline. Start MinIO and try again.") from exc
    except Exception as exc:
        raise _storage_unavailable("Object storage is not ready.") from exc
    _bucket_ready = True


def _public_object_url(object_name: str) -> str:
    public_base = (settings.storage_public_url or f"{'https' if settings.storage_secure else 'http'}://{settings.storage_endpoint}").rstrip("/")
    return f"{public_base}/{settings.storage_bucket}/{object_name}"


def _local_public_object_url(object_name: str) -> str:
    public_base = settings.backend_public_url.rstrip("/")
    return f"{public_base}/media/{object_name.replace(Path.sep, '/')}"


def _upload_user_avatar_local(user_id: str, content: bytes, extension: str) -> str:
    object_name = f"users/{user_id}/avatar/{uuid4().hex}{extension}"
    destination = LOCAL_MEDIA_ROOT / Path(object_name)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(content)
    return _local_public_object_url(object_name)


def upload_user_avatar(user_id: str, content: bytes, content_type: str | None) -> str:
    resolved_content_type = (content_type or "").split(";")[0].strip().lower()
    extension = ALLOWED_IMAGE_TYPES.get(resolved_content_type)
    if not extension:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={"message": "Only JPG, PNG, WebP or GIF avatar images are supported."},
        )

    max_bytes = max(1, settings.storage_max_upload_mb) * 1024 * 1024
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"message": "Avatar image is empty."})
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail={"message": f"Avatar image must be {settings.storage_max_upload_mb}MB or smaller."},
        )

    if not settings.storage_enabled:
        return _upload_user_avatar_local(user_id, content, extension)

    try:
        _ensure_bucket()
        object_name = f"users/{user_id}/avatar/{uuid4().hex}{extension}"
        _storage_client().put_object(
            settings.storage_bucket,
            object_name,
            BytesIO(content),
            length=len(content),
            content_type=resolved_content_type,
        )
        return _public_object_url(object_name)
    except HTTPException:
        return _upload_user_avatar_local(user_id, content, extension)
    except S3Error as exc:
        raise _storage_unavailable("Could not upload avatar image.", exc.code) from exc
    except (OSError, HTTPError):
        return _upload_user_avatar_local(user_id, content, extension)
    except Exception:
        return _upload_user_avatar_local(user_id, content, extension)
