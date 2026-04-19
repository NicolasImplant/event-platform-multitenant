from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, field_validator, model_validator

from app.models.event import EventStatus


class EventCreate(BaseModel):
    title: str
    description: str | None = None
    location: str
    start_date: datetime
    end_date: datetime
    max_capacity: int
    tags: str | None = None

    @field_validator("start_date", "end_date", mode="after")
    @classmethod
    def strip_timezone(cls, v: object) -> object:
        if isinstance(v, datetime) and v.tzinfo is not None:
            return v.replace(tzinfo=None)
        return v

    @field_validator("max_capacity")
    @classmethod
    def capacity_positive(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("La capacidad debe ser mayor a 0")
        return v

    @model_validator(mode="after")
    def dates_coherent(self) -> "EventCreate":
        if self.end_date <= self.start_date:
            raise ValueError("La fecha de fin debe ser posterior a la fecha de inicio")
        return self


class EventUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    location: str | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None
    max_capacity: int | None = None
    status: EventStatus | None = None
    tags: str | None = None

    @field_validator("start_date", "end_date", mode="after")
    @classmethod
    def strip_timezone(cls, v: object) -> object:
        if isinstance(v, datetime) and v.tzinfo is not None:
            return v.replace(tzinfo=None)
        return v


class EventResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    organizer_id: UUID
    title: str
    description: str | None
    location: str
    start_date: datetime
    end_date: datetime
    max_capacity: int
    current_registrations: int
    available_capacity: int
    status: EventStatus
    image_url: str | None
    tags: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class EventSearchParams(BaseModel):
    q: str | None = None           # búsqueda por nombre
    status: EventStatus | None = None
    offset: int = 0
    limit: int = 20