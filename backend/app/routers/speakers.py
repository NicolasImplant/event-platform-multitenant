from uuid import UUID

from fastapi import APIRouter, Depends, File, UploadFile
import uuid as uuid_lib
import io

from app.core.config import settings
from app.core.exceptions import FileSizeExceededException, FileTypeNotAllowedException
from app.dependencies import get_current_user, get_storage, require_admin_or_promotor
from app.interfaces.storage import IStorageService
from app.models.speaker import Speaker
from app.models.user import User
from app.repositories.speaker import SpeakerRepository
from app.schemas.speaker import SpeakerCreate, SpeakerResponse, SpeakerUpdate
from app.database import get_session
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/speakers", tags=["Ponentes"])


def get_speaker_repo(db: AsyncSession = Depends(get_session)) -> SpeakerRepository:
    return SpeakerRepository(db)


@router.get("/", response_model=list[SpeakerResponse])
async def list_speakers(
    current_user: User = Depends(require_admin_or_promotor),
    repo: SpeakerRepository = Depends(get_speaker_repo),
) -> list[SpeakerResponse]:
    """Lista todos los ponentes del tenant. Admin y Promotor."""
    speakers = await repo.get_by_tenant(current_user.tenant_id)
    return [SpeakerResponse.model_validate(s) for s in speakers]


@router.post("/", response_model=SpeakerResponse, status_code=201)
async def create_speaker(
    data: SpeakerCreate,
    current_user: User = Depends(require_admin_or_promotor),
    repo: SpeakerRepository = Depends(get_speaker_repo),
) -> SpeakerResponse:
    """Crea un nuevo ponente en el tenant. Admin y Promotor."""
    speaker = await repo.create(
        {
            "tenant_id": current_user.tenant_id,
            "name": data.name,
            "bio": data.bio,
            "email": data.email,
        }
    )
    return SpeakerResponse.model_validate(speaker)


@router.put("/{speaker_id}", response_model=SpeakerResponse)
async def update_speaker(
    speaker_id: UUID,
    data: SpeakerUpdate,
    current_user: User = Depends(require_admin_or_promotor),
    repo: SpeakerRepository = Depends(get_speaker_repo),
) -> SpeakerResponse:
    """Actualiza los datos de un ponente. Admin y Promotor."""
    speaker = await repo.update(speaker_id, data.model_dump(exclude_none=True))
    return SpeakerResponse.model_validate(speaker)


@router.post("/{speaker_id}/photo", response_model=SpeakerResponse)
async def upload_speaker_photo(
    speaker_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_admin_or_promotor),
    repo: SpeakerRepository = Depends(get_speaker_repo),
    storage: IStorageService = Depends(get_storage),
) -> SpeakerResponse:
    """Sube la foto de perfil de un ponente a MinIO/S3. Admin y Promotor."""
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in settings.STORAGE_ALLOWED_EXTENSIONS_LIST:
        raise FileTypeNotAllowedException(details={"extension": ext})

    content = await file.read()
    if len(content) > settings.STORAGE_MAX_FILE_SIZE_BYTES:
        raise FileSizeExceededException(details={"max_mb": settings.STORAGE_MAX_FILE_SIZE_MB})

    filename = f"{uuid_lib.uuid4()}.{ext}"
    url = await storage.upload(
        io.BytesIO(content), filename, settings.STORAGE_BUCKET_SPEAKERS, file.content_type or "image/jpeg"
    )
    speaker = await repo.update(speaker_id, {"photo_url": url})
    return SpeakerResponse.model_validate(speaker)