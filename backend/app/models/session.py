from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlmodel import Field, Relationship

from app.models.base import BaseModel

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.speaker import Speaker
    from app.models.registration import SessionRegistration


class Session(BaseModel, table=True):
    __tablename__ = "sessions"

    event_id: UUID = Field(foreign_key="events.id", index=True)
    speaker_id: UUID | None = Field(default=None, foreign_key="speakers.id")
    title: str = Field(max_length=300)
    description: str | None = Field(default=None, max_length=2000)
    room: str | None = Field(default=None, max_length=200)
    start_time: datetime
    end_time: datetime
    max_capacity: int | None = Field(default=None, gt=0)  # None = sin límite propio
    current_registrations: int = Field(default=0, ge=0)

    event: "Event" = Relationship(back_populates="sessions")
    speaker: "Speaker" = Relationship(back_populates="sessions")
    registrations: list["SessionRegistration"] = Relationship(back_populates="session")

    @property
    def available_capacity(self) -> int | None:
        if self.max_capacity is None:
            return None
        return self.max_capacity - self.current_registrations