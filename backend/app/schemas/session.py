from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, model_validator


class SessionCreate(BaseModel):
    title: str
    description: str | None = None
    room: str | None = None
    start_time: datetime
    end_time: datetime
    max_capacity: int | None = None
    speaker_id: UUID | None = None

    @model_validator(mode="after")
    def times_coherent(self) -> "SessionCreate":
        if self.end_time <= self.start_time:
            raise ValueError("La hora de fin debe ser posterior a la hora de inicio")
        return self


class SessionUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    room: str | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    max_capacity: int | None = None
    speaker_id: UUID | None = None


class SessionResponse(BaseModel):
    id: UUID
    event_id: UUID
    speaker_id: UUID | None
    title: str
    description: str | None
    room: str | None
    start_time: datetime
    end_time: datetime
    max_capacity: int | None
    current_registrations: int
    available_capacity: int | None
    created_at: datetime

    model_config = {"from_attributes": True}