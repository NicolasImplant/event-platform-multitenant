from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.speaker import Speaker
from app.repositories.base import BaseRepository


class SpeakerRepository(BaseRepository[Speaker]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(Speaker, session)

    async def get_by_tenant(self, tenant_id: UUID) -> list[Speaker]:
        result = await self._session.execute(
            select(Speaker).where(Speaker.tenant_id == tenant_id).order_by(Speaker.name)
        )
        return list(result.scalars().all())