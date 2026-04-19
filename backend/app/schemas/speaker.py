from uuid import UUID

from pydantic import BaseModel, EmailStr


class SpeakerCreate(BaseModel):
    name: str
    bio: str | None = None
    email: EmailStr | None = None


class SpeakerUpdate(BaseModel):
    name: str | None = None
    bio: str | None = None
    email: EmailStr | None = None


class SpeakerResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    name: str
    bio: str | None
    email: str | None
    photo_url: str | None

    model_config = {"from_attributes": True}