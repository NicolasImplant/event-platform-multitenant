from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event, EventStatus
from app.repositories.base import BaseRepository


class EventRepository(BaseRepository[Event]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(Event, session)

    async def search(
        self,
        tenant_id: UUID,
        q: str | None = None,
        status: EventStatus | None = None,
        organizer_id: UUID | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> list[Event]:
        stmt = select(Event).where(Event.tenant_id == tenant_id)

        if q:
            stmt = stmt.where(
                or_(
                    Event.title.ilike(f"%{q}%"),
                    Event.description.ilike(f"%{q}%"),
                    Event.tags.ilike(f"%{q}%"),
                )
            )
        if status:
            stmt = stmt.where(Event.status == status)
        if organizer_id:
            stmt = stmt.where(Event.organizer_id == organizer_id)

        stmt = stmt.order_by(Event.start_date.asc()).offset(offset).limit(limit)
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def count_search(
        self,
        tenant_id: UUID,
        q: str | None = None,
        status: EventStatus | None = None,
        organizer_id: UUID | None = None,
    ) -> int:
        stmt = select(func.count()).select_from(Event).where(Event.tenant_id == tenant_id)

        if q:
            stmt = stmt.where(
                or_(
                    Event.title.ilike(f"%{q}%"),
                    Event.description.ilike(f"%{q}%"),
                    Event.tags.ilike(f"%{q}%"),
                )
            )
        if status:
            stmt = stmt.where(Event.status == status)
        if organizer_id:
            stmt = stmt.where(Event.organizer_id == organizer_id)

        result = await self._session.execute(stmt)
        return result.scalar_one()

    async def increment_registrations(self, event_id: UUID) -> None:
        event = await self.get_by_id(event_id)
        if event:
            event.current_registrations += 1
            if event.is_full:
                event.status = EventStatus.FULL
            self._session.add(event)
            await self._session.commit()

    async def decrement_registrations(self, event_id: UUID) -> None:
        event = await self.get_by_id(event_id)
        if event and event.current_registrations > 0:
            event.current_registrations -= 1
            if event.status == EventStatus.FULL:
                event.status = EventStatus.PUBLISHED
            self._session.add(event)
            await self._session.commit()