from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.exceptions import AppException
from app.core.logging import setup_logging
from app.core.middleware import (
    RequestContextMiddleware,
    TenantMiddleware,
    app_exception_handler,
    unhandled_exception_handler,
)
from app.database import create_tables
from app.routers import auth, events, sessions, speakers, users

setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    await create_tables()
    yield


OPENAPI_TAGS = [
    {"name": "Autenticación", "description": "Registro, login y renovación de tokens JWT."},
    {"name": "Usuarios", "description": "Gestión de usuarios del tenant. CRUD completo (Admin) y perfil propio (todos los roles)."},
    {"name": "Eventos", "description": "Ciclo de vida completo de eventos: creación, publicación, registro de asistentes y control de cupos."},
    {"name": "Sesiones", "description": "Sesiones dentro de un evento: programación, ponentes, validación de horarios y control de capacidad."},
    {"name": "Ponentes", "description": "Gestión de ponentes del tenant. Asignables a sesiones."},
    {"name": "Health", "description": "Estado del servicio."},
]

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "API REST multi-tenant para la gestión de eventos, sesiones y asistentes. "
        "Autenticación mediante JWT Bearer. Incluir `Authorization: Bearer <token>` "
        "en todas las rutas protegidas."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    openapi_tags=OPENAPI_TAGS,
    lifespan=lifespan,
)

# ── Middlewares (orden importa: primero en registrarse, último en ejecutarse) ──
app.add_middleware(TenantMiddleware)
app.add_middleware(RequestContextMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS_LIST,
    allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Exception handlers ────────────────────────────────────────────────────────
app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(Exception, unhandled_exception_handler)

# ── Routers ───────────────────────────────────────────────────────────────────
API_PREFIX = "/api/v1"

app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(events.router, prefix=API_PREFIX)
app.include_router(sessions.router, prefix=API_PREFIX)
app.include_router(speakers.router, prefix=API_PREFIX)


@app.get("/health", tags=["Health"])
async def health() -> dict:
    return {"status": "ok", "version": settings.APP_VERSION, "env": settings.APP_ENV}