from typing import BinaryIO

import aioboto3
import structlog

from app.core.config import settings
from app.core.exceptions import FileUploadException
from app.interfaces.storage import IStorageService

logger = structlog.get_logger(__name__)


class S3StorageService(IStorageService):
    """
    Implementación S3-compatible para MinIO (local) y AWS S3 (producción).
    El backend se controla exclusivamente por variables de entorno.
    """

    def _session(self) -> aioboto3.Session:
        return aioboto3.Session()

    def _client_kwargs(self) -> dict:
        kwargs: dict = {
            "aws_access_key_id": settings.STORAGE_ACCESS_KEY,
            "aws_secret_access_key": settings.STORAGE_SECRET_KEY,
            "region_name": settings.STORAGE_REGION,
        }
        if settings.STORAGE_BACKEND == "minio":
            kwargs["endpoint_url"] = settings.STORAGE_ENDPOINT_URL
        return kwargs

    async def ensure_bucket(self, bucket: str) -> None:
        session = self._session()
        async with session.client("s3", **self._client_kwargs()) as client:
            try:
                await client.head_bucket(Bucket=bucket)
            except Exception:
                await client.create_bucket(Bucket=bucket)
                logger.info("bucket_created", bucket=bucket)

    async def upload(
        self,
        file: BinaryIO,
        filename: str,
        bucket: str,
        content_type: str,
    ) -> str:
        await self.ensure_bucket(bucket)
        session = self._session()
        async with session.client("s3", **self._client_kwargs()) as client:
            try:
                await client.upload_fileobj(
                    file,
                    bucket,
                    filename,
                    ExtraArgs={"ContentType": content_type, "ACL": "public-read"},
                )
                logger.info("file_uploaded", bucket=bucket, filename=filename)
                return await self.get_url(filename, bucket)
            except Exception as exc:
                logger.error("file_upload_failed", bucket=bucket, filename=filename, error=str(exc))
                raise FileUploadException(details={"filename": filename, "bucket": bucket})

    async def delete(self, filename: str, bucket: str) -> None:
        session = self._session()
        async with session.client("s3", **self._client_kwargs()) as client:
            try:
                await client.delete_object(Bucket=bucket, Key=filename)
                logger.info("file_deleted", bucket=bucket, filename=filename)
            except Exception as exc:
                logger.warning("file_delete_failed", bucket=bucket, filename=filename, error=str(exc))

    async def get_url(self, filename: str, bucket: str) -> str:
        base = settings.STORAGE_ENDPOINT_URL.rstrip("/")
        return f"{base}/{bucket}/{filename}"