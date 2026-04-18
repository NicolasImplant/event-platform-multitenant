import structlog

from app.core.exceptions import (
    AlreadyExistsException,
    InvalidCredentialsException,
    NotFoundException,
)
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import UserRole
from app.repositories.tenant import TenantRepository
from app.repositories.user import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse

logger = structlog.get_logger(__name__)


class AuthService:
    def __init__(
        self,
        user_repo: UserRepository,
        tenant_repo: TenantRepository,
    ) -> None:
        self._users = user_repo
        self._tenants = tenant_repo

    async def register(self, data: RegisterRequest) -> TokenResponse:
        # Crear tenant si no existe; si existe y el slug está tomado, error
        existing_tenant = await self._tenants.get_by_slug(data.tenant_slug)
        if existing_tenant:
            raise AlreadyExistsException(
                message=f"El tenant '{data.tenant_slug}' ya existe",
                details={"tenant_slug": data.tenant_slug},
            )

        tenant = await self._tenants.create(
            {
                "slug": data.tenant_slug,
                "name": data.tenant_name,
                "email": data.email,
            }
        )
        logger.info("tenant_created", tenant_id=str(tenant.id), slug=tenant.slug)

        user = await self._users.create(
            {
                "tenant_id": tenant.id,
                "email": data.email,
                "hashed_password": hash_password(data.password),
                "full_name": data.full_name,
                "role": UserRole.ADMIN,  # El primer usuario de un tenant es Admin
            }
        )
        logger.info("user_registered", user_id=str(user.id), email=user.email)

        return self._build_tokens(user)

    async def login(self, data: LoginRequest) -> TokenResponse:
        tenant = await self._tenants.get_by_slug(data.tenant_slug)
        if not tenant or not tenant.is_active:
            raise InvalidCredentialsException()

        user = await self._users.get_by_email_and_tenant(data.email, tenant.id)
        if not user or not user.is_active:
            raise InvalidCredentialsException()

        if not verify_password(data.password, user.hashed_password):
            logger.warning("failed_login_attempt", email=data.email, tenant=data.tenant_slug)
            raise InvalidCredentialsException()

        logger.info("user_logged_in", user_id=str(user.id), role=user.role)
        return self._build_tokens(user)

    async def refresh(self, refresh_token: str) -> TokenResponse:
        payload = decode_token(refresh_token, expected_type="refresh")
        user_id = payload.get("sub")

        from uuid import UUID
        user = await self._users.get_by_id(UUID(user_id))
        if not user or not user.is_active:
            raise NotFoundException(message="Usuario no encontrado o inactivo")

        return self._build_tokens(user)

    def _build_tokens(self, user) -> TokenResponse:
        payload = {
            "sub": str(user.id),
            "tenant_id": str(user.tenant_id),
            "role": user.role,
            "email": user.email,
        }
        return TokenResponse(
            access_token=create_access_token(payload),
            refresh_token=create_refresh_token(payload),
        )