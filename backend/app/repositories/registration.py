from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.registration import EventRegistration, RegistrationStatus, SessionRegistration
from app.repositories.base import BaseRepository


class EventRegistrationRepository(BaseRepository[EventRegistration]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(EventRegistration, session)

    async def get_by_user_and_event(
        self, user_id: UUID, event_id: UUID
    ) -> EventRegistration | None:
        result = await self._session.execute(
            select(EventRegistration).where(
                EventRegistration.user_id == user_id,
                EventRegistration.event_id == event_id,
            )
        )
        return result.scalar_one_or_none()

    async def get_user_registrations(
        self, user_id: UUID, offset: int = 0, limit: int = 20
    ) -> list[EventRegistration]:
        result = await self._session.execute(
            select(EventRegistration)
            .where(
                EventRegistration.user_id == user_id,
                EventRegistration.status == RegistrationStatus.CONFIRMED,
            )
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())

    async def get_event_attendees(
        self, event_id: UUID, offset: int = 0, limit: int = 20
    ) -> list[EventRegistration]:
        result = await self._session.execute(
            select(EventRegistration)
            .where(
                EventRegistration.event_id == event_id,
                EventRegistration.status == RegistrationStatus.CONFIRMED,
            )
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())


class SessionRegistrationRepository(BaseRepository[SessionRegistration]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(SessionRegistration, session)

    async def get_by_user_and_session(
        self, user_id: UUID, session_id: UUID
    ) -> SessionRegistration | None:
        result = await self._session.execute(
            select(SessionRegistration).where(
                SessionRegistration.user_id == user_id,
                SessionRegistration.session_id == session_id,
            )
        )
        return result.scalar_one_or_none()