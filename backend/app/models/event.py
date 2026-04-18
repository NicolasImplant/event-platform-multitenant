from datetime import datetime
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlmodel import Field, Relationship

from app.models.base import BaseModel

if TYPE_CHECKING:
    from app.models.tenant import Tenant
    from app.models.user import User
    from app.models.session import Session
    from app.models.registration import EventRegistration


class EventStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    FULL = "full"          # Se asigna automáticamente al llenarse el cupo
    CANCELLED = "cancelled"
    FINISHED = "finished"  # Se asigna automáticamente al pasar end_date


class Event(BaseModel, table=True):
    __tablename__ = "events"

    tenant_id: UUID = Field(foreign_key="tenants.id", index=True)
    organizer_id: UUID = Field(foreign_key="users.id", index=True)
    title: str = Field(max_length=300, index=True)
    description: str | None = Field(default=None, max_length=5000)
    location: str = Field(max_length=500)
    start_date: datetime
    end_date: datetime
    max_capacity: int = Field(gt=0)
    current_registrations: int = Field(default=0, ge=0)
    status: EventStatus = Field(default=EventStatus.DRAFT)
    image_url: str | None = Field(default=None, max_length=500)
    tags: str | None = Field(default=None, max_length=500)  # CSV para búsqueda simple

    tenant: "Tenant" = Relationship(back_populates="events")
    organizer: "User" = Relationship(back_populates="organized_events")
    sessions: list["Session"] = Relationship(back_populates="event")
    registrations: list["EventRegistration"] = Relationship(back_populates="event")

    @property
    def available_capacity(self) -> int:
        return self.max_capacity - self.current_registrations

    @property
    def is_full(self) -> bool:
        return self.current_registrations >= self.max_capacity