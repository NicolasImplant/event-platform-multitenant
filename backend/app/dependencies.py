from uuid import UUID

import structlog
from fastapi import Depends, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    InsufficientPermissionsException,
    NotFoundException,
    TokenInvalidException,
)
from app.core.security import decode_token
from app.database import get_session
from app.factories.notification import NotificationFactory
from app.factories.storage import StorageFactory
from app.interfaces.notification import INotificationService
from app.interfaces.storage import IStorageService
from app.models.user import User, UserRole
from app.repositories.event import EventRepository
from app.repositories.registration import EventRegistrationRepository, SessionRegistrationRepository
from app.repositories.session import SessionRepository
from app.repositories.tenant import TenantRepository
from app.repositories.user import UserRepository
from app.services.auth import AuthService
from app.services.event import EventService
from app.services.registration import RegistrationService
from app.services.session import SessionService
from app.services.user import UserService

logger = structlog.get_logger(__name__)
bearer_scheme = HTTPBearer()


# ── Sesión DB ─────────────────────────────────────────────────────────────────

async def get_db(session: AsyncSession = Depends(get_session)) -> AsyncSession:
    return session


# ── Infraestructura (Storage / Notifications) ─────────────────────────────────

def get_storage() -> IStorageService:
    return StorageFactory.create()


def get_notification() -> INotificationService:
    return NotificationFactory.create()


# ── Repositorios ──────────────────────────────────────────────────────────────

def get_tenant_repo(db: AsyncSession = Depends(get_db)) -> TenantRepository:
    return TenantRepository(db)


def get_user_repo(db: AsyncSession = Depends(get_db)) -> UserRepository:
    return UserRepository(db)


def get_event_repo(db: AsyncSession = Depends(get_db)) -> EventRepository:
    return EventRepository(db)


def get_session_repo(db: AsyncSession = Depends(get_db)) -> SessionRepository:
    return SessionRepository(db)


def get_event_reg_repo(db: AsyncSession = Depends(get_db)) -> EventRegistrationRepository:
    return EventRegistrationRepository(db)


def get_session_reg_repo(db: AsyncSession = Depends(get_db)) -> SessionRegistrationRepository:
    return SessionRegistrationRepository(db)


# ── Services ──────────────────────────────────────────────────────────────────

def get_auth_service(
    user_repo: UserRepository = Depends(get_user_repo),
    tenant_repo: TenantRepository = Depends(get_tenant_repo),
) -> AuthService:
    return AuthService(user_repo, tenant_repo)


def get_user_service(user_repo: UserRepository = Depends(get_user_repo)) -> UserService:
    return UserService(user_repo)


def get_event_service(event_repo: EventRepository = Depends(get_event_repo)) -> EventService:
    return EventService(event_repo)


def get_session_service(
    session_repo: SessionRepository = Depends(get_session_repo),
    event_repo: EventRepository = Depends(get_event_repo),
) -> SessionService:
    return SessionService(session_repo, event_repo)


def get_registration_service(
    event_repo: EventRepository = Depends(get_event_repo),
    reg_repo: EventRegistrationRepository = Depends(get_event_reg_repo),
    notification: INotificationService = Depends(get_notification),
) -> RegistrationService:
    return RegistrationService(event_repo, reg_repo, notification)


# ── Autenticación ─────────────────────────────────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    user_repo: UserRepository = Depends(get_user_repo),
) -> User:
    payload = decode_token(credentials.credentials, expected_type="access")

    user_id = payload.get("sub")
    if not user_id:
        raise TokenInvalidException()

    user = await user_repo.get_by_id(UUID(user_id))
    if not user or not user.is_active:
        raise NotFoundException(message="Usuario no encontrado o inactivo")

    structlog.contextvars.bind_contextvars(
        user_id=str(user.id),
        user_role=user.role,
    )
    return user


# ── Guards de rol ─────────────────────────────────────────────────────────────

def require_roles(*roles: UserRole):
    """Dependencia que exige que el usuario tenga uno de los roles especificados."""

    async def _guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise InsufficientPermissionsException()
        return current_user

    return _guard


def require_admin() -> User:
    return Depends(require_roles(UserRole.ADMIN))


def require_admin_or_promotor(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in (UserRole.ADMIN, UserRole.PROMOTOR):
        raise InsufficientPermissionsException()
    return current_user