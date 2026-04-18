import shutil
from pathlib import Path
from typing import BinaryIO

import structlog

from app.core.config import settings
from app.interfaces.storage import IStorageService

logger = structlog.get_logger(__name__)

LOCAL_STORAGE_ROOT = Path("storage")


class LocalStorageService(IStorageService):
    """
    Almacenamiento en sistema de archivos local.
    Útil para tests o entornos sin Docker. No recomendado para producción.
    """

    async def ensure_bucket(self, bucket: str) -> None:
        bucket_path = LOCAL_STORAGE_ROOT / bucket
        bucket_path.mkdir(parents=True, exist_ok=True)

    async def upload(
        self,
        file: BinaryIO,
        filename: str,
        bucket: str,
        content_type: str,
    ) -> str:
        await self.ensure_bucket(bucket)
        dest = LOCAL_STORAGE_ROOT / bucket / filename
        with open(dest, "wb") as out:
            shutil.copyfileobj(file, out)
        logger.info("file_saved_local", path=str(dest))
        return await self.get_url(filename, bucket)

    async def delete(self, filename: str, bucket: str) -> None:
        target = LOCAL_STORAGE_ROOT / bucket / filename
        if target.exists():
            target.unlink()
            logger.info("file_deleted_local", path=str(target))

    async def get_url(self, filename: str, bucket: str) -> str:
        host = f"http://{settings.APP_HOST}:{settings.APP_PORT}"
        return f"{host}/static/{bucket}/{filename}"