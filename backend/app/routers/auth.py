from fastapi import APIRouter, Depends

from app.dependencies import get_auth_service, get_current_user
from app.models.user import User
from app.schemas.auth import (
    CurrentUserResponse,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(
    data: RegisterRequest,
    svc: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    """Registra un nuevo tenant con su usuario administrador."""
    return await svc.register(data)


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    svc: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    """Autenticación con email y contraseña. Retorna access y refresh token."""
    return await svc.login(data)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    data: RefreshRequest,
    svc: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    """Renueva el access token usando un refresh token válido."""
    return await svc.refresh(data.refresh_token)


@router.get("/me", response_model=CurrentUserResponse)
async def me(current_user: User = Depends(get_current_user)) -> CurrentUserResponse:
    """Retorna la información del usuario autenticado."""
    return CurrentUserResponse(
        id=str(current_user.id),
        tenant_id=str(current_user.tenant_id),
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        is_active=current_user.is_active,
        is_verified=current_user.is_verified,
    )