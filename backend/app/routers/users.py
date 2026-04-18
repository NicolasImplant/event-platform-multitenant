from uuid import UUID

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_user_service, require_roles
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.user import UserCreate, UserProfileUpdate, UserResponse, UserUpdate
from app.services.user import UserService

router = APIRouter(prefix="/users", tags=["Usuarios"])


@router.get("/", response_model=PaginatedResponse[UserResponse])
async def list_users(
    offset: int = 0,
    limit: int = 20,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    svc: UserService = Depends(get_user_service),
) -> PaginatedResponse[UserResponse]:
    """Lista todos los usuarios del tenant. Solo Admin."""
    users, total = await svc.list_by_tenant(current_user.tenant_id, offset, limit)
    return PaginatedResponse(
        total=total,
        offset=offset,
        limit=limit,
        items=[UserResponse.model_validate(u) for u in users],
    )


@router.post("/", response_model=UserResponse, status_code=201)
async def create_user(
    data: UserCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    svc: UserService = Depends(get_user_service),
) -> UserResponse:
    """Crea un usuario en el tenant. Solo Admin."""
    user = await svc.create(current_user.tenant_id, data)
    return UserResponse.model_validate(user)


@router.get("/me", response_model=UserResponse)
async def get_own_profile(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """Retorna el perfil del usuario autenticado."""
    return UserResponse.model_validate(current_user)


@router.put("/me", response_model=UserResponse)
async def update_own_profile(
    data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    svc: UserService = Depends(get_user_service),
) -> UserResponse:
    """Actualiza el perfil propio (nombre, email)."""
    user = await svc.update_own_profile(current_user.id, current_user.tenant_id, data)
    return UserResponse.model_validate(user)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    svc: UserService = Depends(get_user_service),
) -> UserResponse:
    """Obtiene un usuario por ID. Solo Admin."""
    user = await svc.get_by_id(user_id, current_user.tenant_id)
    return UserResponse.model_validate(user)


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: UUID,
    data: UserUpdate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    svc: UserService = Depends(get_user_service),
) -> UserResponse:
    """Actualiza un usuario (rol, estado, etc.). Solo Admin."""
    user = await svc.update(user_id, current_user.tenant_id, data)
    return UserResponse.model_validate(user)


@router.delete("/{user_id}", status_code=204)
async def deactivate_user(
    user_id: UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    svc: UserService = Depends(get_user_service),
) -> None:
    """Desactiva un usuario (soft delete). Solo Admin."""
    await svc.deactivate(user_id, current_user.tenant_id)