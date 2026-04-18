from app.core.config import settings
from app.interfaces.storage import IStorageService


class StorageFactory:
    """
    Factory Method para instanciar el backend de storage configurado.
    Cambiar STORAGE_BACKEND en .env es suficiente para cambiar de MinIO a S3
    sin modificar ninguna línea de lógica de negocio.
    """

    @staticmethod
    def create() -> IStorageService:
        backend = settings.STORAGE_BACKEND

        if backend in ("minio", "s3"):
            from app.infrastructure.storage.s3_storage import S3StorageService
            return S3StorageService()

        if backend == "local":
            from app.infrastructure.storage.local_storage import LocalStorageService
            return LocalStorageService()

        raise ValueError(f"Storage backend no soportado: '{backend}'")