from datetime import datetime, timezone
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlmodel import Field, Relationship

from app.models.base import BaseModel

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.event import Event
    from app.models.session import Session


class RegistrationStatus(StrEnum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


class EventRegistration(BaseModel, table=True):
    __tablename__ = "event_registrations"

    user_id: UUID = Field(foreign_key="users.id", index=True)
    event_id: UUID = Field(foreign_key="events.id", index=True)
    status: RegistrationStatus = Field(default=RegistrationStatus.CONFIRMED)
    cancelled_at: datetime | None = Field(default=None)

    user: "User" = Relationship(back_populates="registrations")
    event: "Event" = Relationship(back_populates="registrations")


class SessionRegistration(BaseModel, table=True):
    __tablename__ = "session_registrations"

    user_id: UUID = Field(foreign_key="users.id", index=True)
    session_id: UUID = Field(foreign_key="sessions.id", index=True)

    session: "Session" = Relationship(back_populates="registrations")