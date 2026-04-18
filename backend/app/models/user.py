from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlmodel import Field, Relationship

from app.models.base import BaseModel

if TYPE_CHECKING:
    from app.models.tenant import Tenant
    from app.models.event import Event
    from app.models.registration import EventRegistration


class UserRole(StrEnum):
    ADMIN = "admin"
    PROMOTOR = "promotor"
    ASISTENTE = "asistente"


class User(BaseModel, table=True):
    __tablename__ = "users"

    tenant_id: UUID = Field(foreign_key="tenants.id", index=True)
    email: str = Field(max_length=254, index=True)
    hashed_password: str = Field(max_length=255)
    full_name: str = Field(max_length=200)
    role: UserRole = Field(default=UserRole.ASISTENTE)
    is_active: bool = Field(default=True)
    is_verified: bool = Field(default=False)  # Hook para OTP futuro

    tenant: "Tenant" = Relationship(back_populates="users")
    organized_events: list["Event"] = Relationship(back_populates="organizer")
    registrations: list["EventRegistration"] = Relationship(back_populates="user")