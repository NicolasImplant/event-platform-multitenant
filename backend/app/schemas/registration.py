from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.models.registration import RegistrationStatus


class EventRegistrationResponse(BaseModel):
    id: UUID
    user_id: UUID
    event_id: UUID
    status: RegistrationStatus
    created_at: datetime
    cancelled_at: datetime | None

    model_config = {"from_attributes": True}


class SessionRegistrationResponse(BaseModel):
    id: UUID
    user_id: UUID
    session_id: UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class AttendeeResponse(BaseModel):
    user_id: UUID
    full_name: str
    email: str
    status: RegistrationStatus
    registered_at: datetime