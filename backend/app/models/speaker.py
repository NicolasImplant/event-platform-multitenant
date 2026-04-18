from typing import TYPE_CHECKING
from uuid import UUID

from sqlmodel import Field, Relationship

from app.models.base import BaseModel

if TYPE_CHECKING:
    from app.models.tenant import Tenant
    from app.models.session import Session


class Speaker(BaseModel, table=True):
    __tablename__ = "speakers"

    tenant_id: UUID = Field(foreign_key="tenants.id", index=True)
    name: str = Field(max_length=200)
    bio: str | None = Field(default=None, max_length=2000)
    email: str | None = Field(default=None, max_length=254)
    photo_url: str | None = Field(default=None, max_length=500)

    tenant: "Tenant" = Relationship(back_populates="speakers")
    sessions: list["Session"] = Relationship(back_populates="speaker")