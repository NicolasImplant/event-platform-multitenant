from datetime import datetime, timezone
from uuid import UUID

import structlog

from app.core.exceptions import (
    AlreadyRegisteredException,
    EventFullException,
    EventNotPublishedException,
    NotFoundException,
    NotRegisteredException,
    RegistrationNotAllowedException,
)
from app.models.event import Event, EventStatus
from app.models.registration import EventRegistration, RegistrationStatus
from app.repositories.event import EventRepository
from app.repositories.registration import EventRegistrationRepository
from app.interfaces.notification import INotificationService

logger = structlog.get_logger(__name__)


class RegistrationService:
    def __init__(
        self,
        event_repo: EventRepository,
        registration_repo: EventRegistrationRepository,
        notification_svc: INotificationService,
    ) -> None:
        self._events = event_repo
        self._registrations = registration_repo
        self._notifications = notification_svc

    async def register_to_event(
        self, user_id: UUID, event_id: UUID, tenant_id: UUID, user_email: str, user_name: str
    ) -> EventRegistration:
        event = await self._get_published_event(event_id, tenant_id)

        if event.is_full or event.status == EventStatus.FULL:
            raise EventFullException(details={"event_id": str(event_id)})

        existing = await self._registrations.get_by_user_and_event(user_id, event_id)
        if existing and existing.status == RegistrationStatus.CONFIRMED:
            raise AlreadyRegisteredException()

        if existing and existing.status == RegistrationStatus.CANCELLED:
            # Re-activar registro cancelado
            registration = await self._registrations.update(
                existing.id,
                {"status": RegistrationStatus.CONFIRMED, "cancelled_at": None},
            )
        else:
            registration = await self._registrations.create(
                {"user_id": user_id, "event_id": event_id}
            )

        await self._events.increment_registrations(event_id)

        await self._notifications.send_event_confirmation(user_email, user_name, event.title)
        logger.info(
            "event_registration_confirmed",
            user_id=str(user_id),
            event_id=str(event_id),
        )
        return registration

    async def cancel_registration(
        self, user_id: UUID, event_id: UUID, tenant_id: UUID
    ) -> None:
        await self._get_published_event(event_id, tenant_id)

        registration = await self._registrations.get_by_user_and_event(user_id, event_id)
        if not registration or registration.status != RegistrationStatus.CONFIRMED:
            raise NotRegisteredException()

        await self._registrations.update(
            registration.id,
            {
                "status": RegistrationStatus.CANCELLED,
                "cancelled_at": datetime.now(timezone.utc),
            },
        )
        await self._events.decrement_registrations(event_id)
        logger.info("event_registration_cancelled", user_id=str(user_id), event_id=str(event_id))

    async def get_my_registrations(
        self, user_id: UUID, offset: int = 0, limit: int = 20
    ) -> list[EventRegistration]:
        return await self._registrations.get_user_registrations(user_id, offset, limit)

    async def get_event_attendees(
        self, event_id: UUID, tenant_id: UUID, offset: int = 0, limit: int = 20
    ) -> list[EventRegistration]:
        event = await self._events.get_by_id(event_id)
        if not event or event.tenant_id != tenant_id:
            raise NotFoundException(message="Evento no encontrado")
        return await self._registrations.get_event_attendees(event_id, offset, limit)

    async def _get_published_event(self, event_id: UUID, tenant_id: UUID) -> Event:
        event = await self._events.get_by_id(event_id)
        if not event or event.tenant_id != tenant_id:
            raise NotFoundException(message="Evento no encontrado")
        if event.status not in (EventStatus.PUBLISHED, EventStatus.FULL):
            raise EventNotPublishedException(details={"status": event.status})
        return event