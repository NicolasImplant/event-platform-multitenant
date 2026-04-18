from uuid import UUID

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_session_service, require_admin_or_promotor
from app.models.user import User
from app.schemas.session import SessionCreate, SessionResponse, SessionUpdate
from app.services.session import SessionService

router = APIRouter(prefix="/events/{event_id}/sessions", tags=["Sesiones"])


@router.get("/", response_model=list[SessionResponse])
async def list_sessions(
    event_id: UUID,
    current_user: User = Depends(get_current_user),
    svc: SessionService = Depends(get_session_service),
) -> list[SessionResponse]:
    """Lista todas las sesiones de un evento."""
    sessions = await svc.list_by_event(event_id, current_user.tenant_id)
    return [SessionResponse.model_validate(s) for s in sessions]


@router.post("/", response_model=SessionResponse, status_code=201)
async def create_session(
    event_id: UUID,
    data: SessionCreate,
    current_user: User = Depends(require_admin_or_promotor),
    svc: SessionService = Depends(get_session_service),
) -> SessionResponse:
    """Crea una sesión en el evento. Admin y Promotor dueño."""
    session = await svc.create(
        event_id, current_user.tenant_id, current_user.id, current_user.role, data
    )
    return SessionResponse.model_validate(session)


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    event_id: UUID,
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    svc: SessionService = Depends(get_session_service),
) -> SessionResponse:
    """Detalle de una sesión."""
    session = await svc.get_by_id(session_id, event_id)
    return SessionResponse.model_validate(session)


@router.put("/{session_id}", response_model=SessionResponse)
async def update_session(
    event_id: UUID,
    session_id: UUID,
    data: SessionUpdate,
    current_user: User = Depends(require_admin_or_promotor),
    svc: SessionService = Depends(get_session_service),
) -> SessionResponse:
    """Actualiza una sesión. Admin y Promotor dueño del evento."""
    session = await svc.update(
        session_id, event_id, current_user.tenant_id, current_user.id, current_user.role, data
    )
    return SessionResponse.model_validate(session)


@router.delete("/{session_id}", status_code=204)
async def delete_session(
    event_id: UUID,
    session_id: UUID,
    current_user: User = Depends(require_admin_or_promotor),
    svc: SessionService = Depends(get_session_service),
) -> None:
    """Elimina una sesión. Admin y Promotor dueño del evento."""
    await svc.delete(session_id, event_id, current_user.tenant_id, current_user.id, current_user.role)