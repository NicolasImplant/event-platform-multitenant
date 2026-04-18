from datetime import datetime

from pydantic import BaseModel

from app.models.registration import RegistrationStatus


class EventRegistrationResponse(BaseModel):
    id: str
    user_id: str
    event_id: str
    status: RegistrationStatus
    created_at: datetime
    cancelled_at: datetime | None

    model_config = {"from_attributes": True}


class SessionRegistrationResponse(BaseModel):
    id: str
    user_id: str
    session_id: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AttendeeResponse(BaseModel):
    user_id: str
    full_name: str
    email: str
    status: RegistrationStatus
    registered_at: datetime