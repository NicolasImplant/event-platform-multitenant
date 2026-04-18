from datetime import datetime, timezone
from uuid import UUID

import structlog

from app.core.config import settings
from app.core.exceptions import (
    CapacityExceededException,
    InsufficientPermissionsException,
    NotFoundException,
)
from app.models.event import Event, EventStatus
from app.models.user import UserRole
from app.repositories.event import EventRepository
from app.schemas.event import EventCreate, EventSearchParams, EventUpdate

logger = structlog.get_logger(__name__)


class EventService:
    def __init__(self, event_repo: EventRepository) -> None:
        self._events = event_repo

    async def search(
        self, tenant_id: UUID, params: EventSearchParams
    ) -> tuple[list[Event], int]:
        events = await self._events.search(
            tenant_id=tenant_id,
            q=params.q,
            status=params.status,
            offset=params.offset,
            limit=min(params.limit, settings.PAGINATION_MAX_SIZE),
        )
        total = await self._events.count_search(
            tenant_id=tenant_id,
            q=params.q,
            status=params.status,
        )
        return events, total

    async def get_by_id(self, event_id: UUID, tenant_id: UUID) -> Event:
        event = await self._events.get_by_id(event_id)
        if not event or event.tenant_id != tenant_id:
            raise NotFoundException(message="Evento no encontrado")
        return event

    async def create(
        self, tenant_id: UUID, organizer_id: UUID, data: EventCreate
    ) -> Event:
        if data.max_capacity > settings.EVENT_MAX_CAPACITY_LIMIT:
            raise CapacityExceededException(
                details={"limit": settings.EVENT_MAX_CAPACITY_LIMIT}
            )

        event = await self._events.create(
            {
                "tenant_id": tenant_id,
                "organizer_id": organizer_id,
                "title": data.title,
                "description": data.description,
                "location": data.location,
                "start_date": data.start_date,
                "end_date": data.end_date,
                "max_capacity": data.max_capacity,
                "tags": data.tags,
            }
        )
        logger.info("event_created", event_id=str(event.id), title=event.title)
        return event

    async def update(
        self,
        event_id: UUID,
        tenant_id: UUID,
        requesting_user_id: UUID,
        requesting_role: UserRole,
        data: EventUpdate,
    ) -> Event:
        event = await self.get_by_id(event_id, tenant_id)
        self._assert_can_modify(event, requesting_user_id, requesting_role)

        update_data = data.model_dump(exclude_none=True)
        updated = await self._events.update(event_id, update_data)
        logger.info("event_updated", event_id=str(event_id))
        return updated

    async def delete(
        self,
        event_id: UUID,
        tenant_id: UUID,
        requesting_user_id: UUID,
        requesting_role: UserRole,
    ) -> None:
        event = await self.get_by_id(event_id, tenant_id)
        self._assert_can_modify(event, requesting_user_id, requesting_role)
        await self._events.update(event_id, {"status": EventStatus.CANCELLED})
        logger.info("event_cancelled", event_id=str(event_id))

    async def update_image(self, event_id: UUID, tenant_id: UUID, image_url: str) -> Event:
        event = await self.get_by_id(event_id, tenant_id)
        return await self._events.update(event.id, {"image_url": image_url})

    def _assert_can_modify(
        self, event: Event, user_id: UUID, role: UserRole
    ) -> None:
        if role == UserRole.ADMIN:
            return
        if role == UserRole.PROMOTOR and event.organizer_id == user_id:
            return
        raise InsufficientPermissionsException()