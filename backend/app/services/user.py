from uuid import UUID

import structlog

from app.core.exceptions import AlreadyExistsException, NotFoundException
from app.core.security import hash_password
from app.models.user import User
from app.repositories.user import UserRepository
from app.schemas.user import UserCreate, UserProfileUpdate, UserUpdate

logger = structlog.get_logger(__name__)


class UserService:
    def __init__(self, user_repo: UserRepository) -> None:
        self._users = user_repo

    async def list_by_tenant(
        self, tenant_id: UUID, offset: int = 0, limit: int = 20
    ) -> tuple[list[User], int]:
        users = await self._users.get_by_tenant(tenant_id, offset, limit)
        total = await self._users.count_by_tenant(tenant_id)
        return users, total

    async def get_by_id(self, user_id: UUID, tenant_id: UUID) -> User:
        user = await self._users.get_by_id(user_id)
        if not user or user.tenant_id != tenant_id:
            raise NotFoundException(message="Usuario no encontrado")
        return user

    async def create(self, tenant_id: UUID, data: UserCreate) -> User:
        existing = await self._users.get_by_email_and_tenant(data.email, tenant_id)
        if existing:
            raise AlreadyExistsException(
                message="Ya existe un usuario con ese email en este tenant",
                details={"email": data.email},
            )
        user = await self._users.create(
            {
                "tenant_id": tenant_id,
                "email": data.email,
                "hashed_password": hash_password(data.password),
                "full_name": data.full_name,
                "role": data.role,
            }
        )
        logger.info("user_created", user_id=str(user.id), role=user.role)
        return user

    async def update(self, user_id: UUID, tenant_id: UUID, data: UserUpdate) -> User:
        user = await self.get_by_id(user_id, tenant_id)
        update_data = data.model_dump(exclude_none=True)
        updated = await self._users.update(user.id, update_data)
        logger.info("user_updated", user_id=str(user_id))
        return updated

    async def update_own_profile(
        self, user_id: UUID, tenant_id: UUID, data: UserProfileUpdate
    ) -> User:
        user = await self.get_by_id(user_id, tenant_id)
        update_data = data.model_dump(exclude_none=True)
        updated = await self._users.update(user.id, update_data)
        return updated

    async def deactivate(self, user_id: UUID, tenant_id: UUID) -> None:
        user = await self.get_by_id(user_id, tenant_id)
        await self._users.update(user.id, {"is_active": False})
        logger.info("user_deactivated", user_id=str(user_id))