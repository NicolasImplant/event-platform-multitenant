from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.session import Session
from app.repositories.base import BaseRepository


class SessionRepository(BaseRepository[Session]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(Session, session)

    async def get_by_event(self, event_id: UUID) -> list[Session]:
        result = await self._session.execute(
            select(Session)
            .where(Session.event_id == event_id)
            .order_by(Session.start_time.asc())
        )
        return list(result.scalars().all())

    async def get_overlapping(
        self,
        event_id: UUID,
        start_time,
        end_time,
        room: str | None = None,
        exclude_id: UUID | None = None,
    ) -> list[Session]:
        """Detecta sesiones que se solapan en el mismo room y evento."""
        stmt = (
            select(Session)
            .where(Session.event_id == event_id)
            .where(Session.start_time < end_time)
            .where(Session.end_time > start_time)
        )
        if room:
            stmt = stmt.where(Session.room == room)
        if exclude_id:
            stmt = stmt.where(Session.id != exclude_id)

        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def increment_registrations(self, session_id: UUID) -> None:
        session = await self.get_by_id(session_id)
        if session:
            session.current_registrations += 1
            self._session.add(session)
            await self._session.commit()