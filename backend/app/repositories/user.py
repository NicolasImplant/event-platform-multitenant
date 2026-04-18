from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(User, session)

    async def get_by_email_and_tenant(self, email: str, tenant_id: UUID) -> User | None:
        result = await self._session.execute(
            select(User).where(User.email == email, User.tenant_id == tenant_id)
        )
        return result.scalar_one_or_none()

    async def get_by_tenant(self, tenant_id: UUID, offset: int = 0, limit: int = 20) -> list[User]:
        result = await self._session.execute(
            select(User)
            .where(User.tenant_id == tenant_id)
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())

    async def count_by_tenant(self, tenant_id: UUID) -> int:
        from sqlalchemy import func
        result = await self._session.execute(
            select(func.count()).select_from(User).where(User.tenant_id == tenant_id)
        )
        return result.scalar_one()