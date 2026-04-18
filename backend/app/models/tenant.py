from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship

from app.models.base import BaseModel

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.event import Event
    from app.models.speaker import Speaker


class Tenant(BaseModel, table=True):
    __tablename__ = "tenants"

    slug: str = Field(unique=True, index=True, max_length=100)
    name: str = Field(max_length=200)
    email: str = Field(max_length=254, index=True)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = Field(default=None, max_length=500)
    is_active: bool = Field(default=True)

    users: list["User"] = Relationship(back_populates="tenant")
    events: list["Event"] = Relationship(back_populates="tenant")
    speakers: list["Speaker"] = Relationship(back_populates="tenant")