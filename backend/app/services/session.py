from uuid import UUID

import structlog

from app.core.exceptions import (
    InsufficientPermissionsException,
    NotFoundException,
    ScheduleConflictException,
    SessionOutOfEventRangeException,
)
from app.models.event import Event
from app.models.session import Session
from app.models.user import UserRole
from app.repositories.event import EventRepository
from app.repositories.session import SessionRepository
from app.schemas.session import SessionCreate, SessionUpdate

logger = structlog.get_logger(__name__)


class SessionService:
    def __init__(
        self,
        session_repo: SessionRepository,
        event_repo: EventRepository,
    ) -> None:
        self._sessions = session_repo
        self._events = event_repo

    async def list_by_event(self, event_id: UUID, tenant_id: UUID) -> list[Session]:
        event = await self._get_event(event_id, tenant_id)
        return await self._sessions.get_by_event(event.id)

    async def get_by_id(self, session_id: UUID, event_id: UUID) -> Session:
        session = await self._sessions.get_by_id(session_id)
        if not session or session.event_id != event_id:
            raise NotFoundException(message="Sesión no encontrada")
        return session

    async def create(
        self,
        event_id: UUID,
        tenant_id: UUID,
        requesting_user_id: UUID,
        requesting_role: UserRole,
        data: SessionCreate,
    ) -> Session:
        event = await self._get_event(event_id, tenant_id)
        self._assert_can_modify(event, requesting_user_id, requesting_role)
        self._validate_within_event(event, data.start_time, data.end_time)
        await self._validate_no_overlap(event_id, data.start_time, data.end_time, data.room)

        session = await self._sessions.create(
            {
                "event_id": event_id,
                "speaker_id": data.speaker_id,
                "title": data.title,
                "description": data.description,
                "room": data.room,
                "start_time": data.start_time,
                "end_time": data.end_time,
                "max_capacity": data.max_capacity,
            }
        )
        logger.info("session_created", session_id=str(session.id), event_id=str(event_id))
        return session

    async def update(
        self,
        session_id: UUID,
        event_id: UUID,
        tenant_id: UUID,
        requesting_user_id: UUID,
        requesting_role: UserRole,
        data: SessionUpdate,
    ) -> Session:
        event = await self._get_event(event_id, tenant_id)
        self._assert_can_modify(event, requesting_user_id, requesting_role)
        session = await self.get_by_id(session_id, event_id)

        update_data = data.model_dump(exclude_none=True)

        new_start = update_data.get("start_time", session.start_time)
        new_end = update_data.get("end_time", session.end_time)
        new_room = update_data.get("room", session.room)

        self._validate_within_event(event, new_start, new_end)
        await self._validate_no_overlap(event_id, new_start, new_end, new_room, exclude_id=session_id)

        updated = await self._sessions.update(session_id, update_data)
        logger.info("session_updated", session_id=str(session_id))
        return updated

    async def delete(
        self,
        session_id: UUID,
        event_id: UUID,
        tenant_id: UUID,
        requesting_user_id: UUID,
        requesting_role: UserRole,
    ) -> None:
        event = await self._get_event(event_id, tenant_id)
        self._assert_can_modify(event, requesting_user_id, requesting_role)
        await self.get_by_id(session_id, event_id)
        await self._sessions.delete(session_id)
        logger.info("session_deleted", session_id=str(session_id))

    async def _get_event(self, event_id: UUID, tenant_id: UUID) -> Event:
        event = await self._events.get_by_id(event_id)
        if not event or event.tenant_id != tenant_id:
            raise NotFoundException(message="Evento no encontrado")
        return event

    def _assert_can_modify(self, event: Event, user_id: UUID, role: UserRole) -> None:
        if role == UserRole.ADMIN:
            return
        if role == UserRole.PROMOTOR and event.organizer_id == user_id:
            return
        raise InsufficientPermissionsException()

    def _validate_within_event(self, event: Event, start_time, end_time) -> None:
        if start_time < event.start_date or end_time > event.end_date:
            raise SessionOutOfEventRangeException(
                details={
                    "event_start": event.start_date.isoformat(),
                    "event_end": event.end_date.isoformat(),
                }
            )

    async def _validate_no_overlap(
        self, event_id, start_time, end_time, room, exclude_id=None
    ) -> None:
        conflicts = await self._sessions.get_overlapping(
            event_id, start_time, end_time, room, exclude_id
        )
        if conflicts:
            raise ScheduleConflictException(
                details={"conflicting_session_ids": [str(s.id) for s in conflicts]}
            )