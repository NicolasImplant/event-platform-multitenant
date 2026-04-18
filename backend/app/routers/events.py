from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, UploadFile

from app.core.exceptions import FileSizeExceededException, FileTypeNotAllowedException
from app.core.config import settings
from app.dependencies import (
    get_current_user,
    get_event_service,
    get_registration_service,
    get_storage,
    require_admin_or_promotor,
    require_roles,
)
from app.interfaces.storage import IStorageService
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.event import EventCreate, EventResponse, EventSearchParams, EventUpdate
from app.schemas.registration import AttendeeResponse, EventRegistrationResponse
from app.services.event import EventService
from app.services.registration import RegistrationService
import uuid as uuid_lib

router = APIRouter(prefix="/events", tags=["Eventos"])


@router.get("/", response_model=PaginatedResponse[EventResponse])
async def list_events(
    q: str | None = Query(default=None, description="Búsqueda por nombre o descripción"),
    status: str | None = Query(default=None),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    svc: EventService = Depends(get_event_service),
) -> PaginatedResponse[EventResponse]:
    """Lista eventos del tenant con búsqueda y paginación."""
    params = EventSearchParams(q=q, status=status, offset=offset, limit=limit)
    events, total = await svc.search(current_user.tenant_id, params)
    return PaginatedResponse(
        total=total,
        offset=offset,
        limit=limit,
        items=[EventResponse.model_validate(e) for e in events],
    )


@router.post("/", response_model=EventResponse, status_code=201)
async def create_event(
    data: EventCreate,
    current_user: User = Depends(require_admin_or_promotor),
    svc: EventService = Depends(get_event_service),
) -> EventResponse:
    """Crea un evento. Admin y Promotor."""
    event = await svc.create(current_user.tenant_id, current_user.id, data)
    return EventResponse.model_validate(event)


@router.get("/my-registrations", response_model=list[EventRegistrationResponse])
async def my_registrations(
    offset: int = 0,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    svc: RegistrationService = Depends(get_registration_service),
) -> list[EventRegistrationResponse]:
    """Eventos a los que el usuario está registrado."""
    registrations = await svc.get_my_registrations(current_user.id, offset, limit)
    return [EventRegistrationResponse.model_validate(r) for r in registrations]


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(
    event_id: UUID,
    current_user: User = Depends(get_current_user),
    svc: EventService = Depends(get_event_service),
) -> EventResponse:
    """Detalle de un evento."""
    event = await svc.get_by_id(event_id, current_user.tenant_id)
    return EventResponse.model_validate(event)


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: UUID,
    data: EventUpdate,
    current_user: User = Depends(get_current_user),
    svc: EventService = Depends(get_event_service),
) -> EventResponse:
    """Actualiza un evento. Admin o Promotor dueño del evento."""
    event = await svc.update(
        event_id, current_user.tenant_id, current_user.id, current_user.role, data
    )
    return EventResponse.model_validate(event)


@router.delete("/{event_id}", status_code=204)
async def delete_event(
    event_id: UUID,
    current_user: User = Depends(get_current_user),
    svc: EventService = Depends(get_event_service),
) -> None:
    """Cancela un evento (soft delete). Admin o Promotor dueño."""
    await svc.delete(event_id, current_user.tenant_id, current_user.id, current_user.role)


@router.post("/{event_id}/image", response_model=EventResponse)
async def upload_event_image(
    event_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    svc: EventService = Depends(get_event_service),
    storage: IStorageService = Depends(get_storage),
) -> EventResponse:
    """Sube imagen del evento a MinIO/S3."""
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in settings.STORAGE_ALLOWED_EXTENSIONS_LIST:
        raise FileTypeNotAllowedException(details={"extension": ext})

    content = await file.read()
    if len(content) > settings.STORAGE_MAX_FILE_SIZE_BYTES:
        raise FileSizeExceededException(
            details={"max_mb": settings.STORAGE_MAX_FILE_SIZE_MB}
        )

    import io
    filename = f"{uuid_lib.uuid4()}.{ext}"
    url = await storage.upload(
        io.BytesIO(content), filename, settings.STORAGE_BUCKET_EVENTS, file.content_type or "image/jpeg"
    )
    event = await svc.update_image(event_id, current_user.tenant_id, url)
    return EventResponse.model_validate(event)


@router.post("/{event_id}/register", response_model=EventRegistrationResponse, status_code=201)
async def register_to_event(
    event_id: UUID,
    current_user: User = Depends(require_roles(UserRole.ASISTENTE)),
    svc: RegistrationService = Depends(get_registration_service),
) -> EventRegistrationResponse:
    """Registra al asistente en un evento."""
    registration = await svc.register_to_event(
        current_user.id,
        event_id,
        current_user.tenant_id,
        current_user.email,
        current_user.full_name,
    )
    return EventRegistrationResponse.model_validate(registration)


@router.delete("/{event_id}/register", status_code=204)
async def cancel_registration(
    event_id: UUID,
    current_user: User = Depends(require_roles(UserRole.ASISTENTE)),
    svc: RegistrationService = Depends(get_registration_service),
) -> None:
    """Cancela la inscripción del asistente al evento."""
    await svc.cancel_registration(current_user.id, event_id, current_user.tenant_id)


@router.get("/{event_id}/attendees", response_model=list[EventRegistrationResponse])
async def get_attendees(
    event_id: UUID,
    offset: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_admin_or_promotor),
    svc: RegistrationService = Depends(get_registration_service),
) -> list[EventRegistrationResponse]:
    """Lista de asistentes confirmados. Admin y Promotor."""
    registrations = await svc.get_event_attendees(
        event_id, current_user.tenant_id, offset, limit
    )
    return [EventRegistrationResponse.model_validate(r) for r in registrations]