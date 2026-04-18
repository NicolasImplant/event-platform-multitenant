from abc import ABC, abstractmethod
from typing import BinaryIO


class IStorageService(ABC):
    """Contrato para cualquier backend de almacenamiento de archivos."""

    @abstractmethod
    async def upload(
        self,
        file: BinaryIO,
        filename: str,
        bucket: str,
        content_type: str,
    ) -> str:
        """Sube un archivo y retorna su URL pública."""
        ...

    @abstractmethod
    async def delete(self, filename: str, bucket: str) -> None:
        """Elimina un archivo del storage."""
        ...

    @abstractmethod
    async def get_url(self, filename: str, bucket: str) -> str:
        """Retorna la URL pública de un archivo existente."""
        ...

    @abstractmethod
    async def ensure_bucket(self, bucket: str) -> None:
        """Crea el bucket si no existe."""
        ...