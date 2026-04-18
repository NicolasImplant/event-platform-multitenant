from typing import Any


class AppException(Exception):
    status_code: int = 500
    error_code: str = "INTERNAL_ERROR"
    message: str = "An unexpected error occurred"

    def __init__(
        self,
        message: str | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.message = message or self.__class__.message
        self.details = details or {}
        super().__init__(self.message)


# ── Auth ──────────────────────────────────────────────────────────────────────

class AuthException(AppException):
    status_code = 401
    error_code = "AUTH_ERROR"
    message = "Authentication error"


class InvalidCredentialsException(AuthException):
    error_code = "INVALID_CREDENTIALS"
    message = "Email o contraseña incorrectos"


class TokenExpiredException(AuthException):
    error_code = "TOKEN_EXPIRED"
    message = "El token ha expirado"


class TokenInvalidException(AuthException):
    error_code = "TOKEN_INVALID"
    message = "Token inválido"


class InsufficientPermissionsException(AppException):
    status_code = 403
    error_code = "INSUFFICIENT_PERMISSIONS"
    message = "No tienes permisos para realizar esta acción"


# ── Recursos ──────────────────────────────────────────────────────────────────

class NotFoundException(AppException):
    status_code = 404
    error_code = "NOT_FOUND"
    message = "Recurso no encontrado"


class AlreadyExistsException(AppException):
    status_code = 409
    error_code = "ALREADY_EXISTS"
    message = "El recurso ya existe"


class ConflictException(AppException):
    status_code = 409
    error_code = "CONFLICT"
    message = "Conflicto con el estado actual del recurso"


# ── Negocio ───────────────────────────────────────────────────────────────────

class BusinessException(AppException):
    status_code = 422
    error_code = "BUSINESS_ERROR"
    message = "Error de lógica de negocio"


class EventFullException(BusinessException):
    error_code = "EVENT_FULL"
    message = "El evento no tiene cupos disponibles"


class EventNotPublishedException(BusinessException):
    error_code = "EVENT_NOT_PUBLISHED"
    message = "El evento no está disponible para registro"


class ScheduleConflictException(BusinessException):
    error_code = "SCHEDULE_CONFLICT"
    message = "El horario de la sesión se solapa con otra sesión existente"


class SessionOutOfEventRangeException(BusinessException):
    error_code = "SESSION_OUT_OF_RANGE"
    message = "La sesión debe estar dentro del rango de fechas del evento"


class RegistrationNotAllowedException(BusinessException):
    error_code = "REGISTRATION_NOT_ALLOWED"
    message = "No es posible registrarse a este evento"


class AlreadyRegisteredException(BusinessException):
    error_code = "ALREADY_REGISTERED"
    message = "Ya estás registrado en este evento"


class NotRegisteredException(BusinessException):
    error_code = "NOT_REGISTERED"
    message = "No estás registrado en este evento"


class CapacityExceededException(BusinessException):
    error_code = "CAPACITY_EXCEEDED"
    message = "La capacidad solicitada supera el límite permitido"


# ── Storage ───────────────────────────────────────────────────────────────────

class StorageException(AppException):
    status_code = 500
    error_code = "STORAGE_ERROR"
    message = "Error en el servicio de almacenamiento"


class FileUploadException(StorageException):
    error_code = "FILE_UPLOAD_ERROR"
    message = "Error al subir el archivo"


class FileSizeExceededException(StorageException):
    status_code = 422
    error_code = "FILE_SIZE_EXCEEDED"
    message = "El archivo supera el tamaño máximo permitido"


class FileTypeNotAllowedException(StorageException):
    status_code = 422
    error_code = "FILE_TYPE_NOT_ALLOWED"
    message = "Tipo de archivo no permitido"