from typing import Any, Generic, TypeVar
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import SQLModel

from app.interfaces.repository import IRepository

ModelT = TypeVar("ModelT", bound=SQLModel)


class BaseRepository(IRepository[ModelT], Generic[ModelT]):
    """Implementación base con operaciones CRUD genéricas sobre SQLModel/SQLAlchemy async."""

    def __init__(self, model: type[ModelT], session: AsyncSession) -> None:
        self._model = model
        self._session = session

    async def get_by_id(self, id: UUID) -> ModelT | None:
        return await self._session.get(self._model, id)

    async def get_all(
        self,
        offset: int = 0,
        limit: int = 20,
        filters: dict[str, Any] | None = None,
    ) -> list[ModelT]:
        stmt = select(self._model)
        if filters:
            for attr, value in filters.items():
                if value is not None:
                    stmt = stmt.where(getattr(self._model, attr) == value)
        stmt = stmt.offset(offset).limit(limit)
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def create(self, data: dict[str, Any]) -> ModelT:
        instance = self._model(**data)
        self._session.add(instance)
        await self._session.commit()
        await self._session.refresh(instance)
        return instance

    async def update(self, id: UUID, data: dict[str, Any]) -> ModelT | None:
        instance = await self.get_by_id(id)
        if not instance:
            return None
        from datetime import datetime, timezone
        data["updated_at"] = datetime.now(timezone.utc)
        for key, value in data.items():
            if hasattr(instance, key):
                setattr(instance, key, value)
        self._session.add(instance)
        await self._session.commit()
        await self._session.refresh(instance)
        return instance

    async def delete(self, id: UUID) -> bool:
        instance = await self.get_by_id(id)
        if not instance:
            return False
        await self._session.delete(instance)
        await self._session.commit()
        return True

    async def count(self, filters: dict[str, Any] | None = None) -> int:
        stmt = select(func.count()).select_from(self._model)
        if filters:
            for attr, value in filters.items():
                if value is not None:
                    stmt = stmt.where(getattr(self._model, attr) == value)
        result = await self._session.execute(stmt)
        return result.scalar_one()