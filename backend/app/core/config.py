from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Aplicación ────────────────────────────────────────────────────────────
    APP_NAME: str = "Mis Eventos"
    APP_VERSION: str = "0.1.0"
    APP_ENV: Literal["development", "testing", "production"] = "development"
    APP_DEBUG: bool = False
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    APP_SECRET_KEY: str

    # ── Base de Datos ─────────────────────────────────────────────────────────
    DB_HOST: str
    DB_PORT: int = 5432
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10
    DB_ECHO_SQL: bool = False

    @property
    def DATABASE_URL(self) -> str:
        return (
            f"postgresql+asyncpg://{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )

    @property
    def DATABASE_URL_SYNC(self) -> str:
        return (
            f"postgresql+psycopg2://{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )

    # ── JWT ───────────────────────────────────────────────────────────────────
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── Storage ───────────────────────────────────────────────────────────────
    STORAGE_BACKEND: Literal["minio", "s3", "local"] = "minio"
    STORAGE_ENDPOINT_URL: str = "http://localhost:9000"      # URL interna (Docker → MinIO)
    STORAGE_PUBLIC_URL: str = "http://localhost:9000"         # URL que ve el browser
    STORAGE_ACCESS_KEY: str = ""
    STORAGE_SECRET_KEY: str = ""
    STORAGE_BUCKET_EVENTS: str = "events"
    STORAGE_BUCKET_SPEAKERS: str = "speakers"
    STORAGE_REGION: str = "us-east-1"
    STORAGE_USE_SSL: bool = False
    STORAGE_MAX_FILE_SIZE_MB: int = 5
    STORAGE_ALLOWED_EXTENSIONS: str = "jpg,jpeg,png,webp"

    @property
    def STORAGE_ALLOWED_EXTENSIONS_LIST(self) -> list[str]:
        return [ext.strip().lower() for ext in self.STORAGE_ALLOWED_EXTENSIONS.split(",")]

    @property
    def STORAGE_MAX_FILE_SIZE_BYTES(self) -> int:
        return self.STORAGE_MAX_FILE_SIZE_MB * 1024 * 1024

    # ── MinIO ─────────────────────────────────────────────────────────────────
    MINIO_ROOT_USER: str = ""
    MINIO_ROOT_PASSWORD: str = ""
    MINIO_PORT: int = 9000
    MINIO_CONSOLE_PORT: int = 9001

    # ── Logging ───────────────────────────────────────────────────────────────
    LOG_LEVEL: str = "DEBUG"
    LOG_FORMAT: Literal["json", "text"] = "text"
    LOG_FILE_ENABLED: bool = False
    LOG_FILE_PATH: str = "logs/app.log"

    # ── Paginación ────────────────────────────────────────────────────────────
    PAGINATION_DEFAULT_SIZE: int = 20
    PAGINATION_MAX_SIZE: int = 100

    # ── Reglas de negocio ─────────────────────────────────────────────────────
    EVENT_MAX_CAPACITY_LIMIT: int = 10000
    EVENT_SEARCH_MIN_CHARS: int = 2
    SESSION_OVERLAP_BUFFER_MINUTES: int = 0

    # ── Seguridad / CORS ──────────────────────────────────────────────────────
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"
    CORS_ALLOW_CREDENTIALS: bool = True
    BCRYPT_ROUNDS: int = 12

    @property
    def CORS_ORIGINS_LIST(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]

    # ── OTP (preparado, no activo) ─────────────────────────────────────────────
    OTP_ENABLED: bool = False
    OTP_EXPIRE_MINUTES: int = 10
    OTP_LENGTH: int = 6


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()