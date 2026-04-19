# Mis Eventos — Backend API

## 1. Visión General

**Mis Eventos** es un microservicio backend diseñado para centralizar la gestión de eventos, sesiones y asistentes para organizaciones multi-tenant. Su función principal es proveer una API REST segura que soporta el ciclo de vida completo de un evento: desde la creación por parte de un promotor, hasta el registro de asistentes, el control de cupos y la programación de sesiones con ponentes.

El sistema está construido sobre los principios **SOLID** e implementa el patrón **Factory Method** para desacoplar los backends de almacenamiento de archivos (MinIO local / AWS S3 en producción) y los servicios de notificación, permitiendo intercambiarlos exclusivamente mediante variables de entorno, sin modificar ninguna línea de lógica de negocio.

La arquitectura multi-tenant garantiza aislamiento total de datos entre organizaciones: usuarios, eventos y sesiones están siempre acotados al tenant del usuario autenticado, resuelto mediante header `X-Tenant-ID` y propagado en el JWT.

---

## 2. Stack Tecnológico

| Categoría | Tecnología | Versión |
|---|---|---|
| Lenguaje | Python | 3.12 |
| Framework | FastAPI | ^0.115 |
| ORM | SQLModel + SQLAlchemy async | ^0.0.21 / ^2.0 |
| Driver BD | asyncpg | ^0.30 |
| Migraciones | Alembic | ^1.14 |
| Base de datos | PostgreSQL | 16 (Alpine) |
| Storage local | MinIO (S3-compatible) | latest |
| Auth | JWT (python-jose) + bcrypt (passlib) | ^3.3 / ^1.7 |
| Validación / Config | Pydantic v2 + pydantic-settings | ^2.6 |
| Logging | structlog (JSON estructurado) | ^24.4 |
| Cliente HTTP / tests | httpx + pytest-asyncio | ^0.28 / ^0.24 |
| Gestión deps | Poetry | ^1.8 |
| Contenedores | Docker + Docker Compose | — |
| Docs API | OpenAPI 3 / Swagger (nativo FastAPI) | — |

---

## 3. Arquitectura

### 3.1. Principios de diseño

El proyecto implementa **SOLID** de forma estricta por capas:

| Principio | Aplicación concreta |
|---|---|
| **S** — Single Responsibility | Routers solo hablan HTTP. Services solo contienen lógica de negocio. Repositories solo acceden a datos. |
| **O** — Open/Closed | Las implementaciones de storage y notificación se pueden extender sin modificar el código consumidor. |
| **L** — Liskov Substitution | `S3StorageService` y `LocalStorageService` implementan `IStorageService`; son intercambiables sin impacto. |
| **I** — Interface Segregation | ABCs pequeñas y enfocadas: `IStorageService`, `INotificationService`, `IRepository[T]`. |
| **D** — Dependency Inversion | Services y routers reciben dependencias por inyección vía `fastapi.Depends`; nunca las instancian. |

El patrón **Factory Method** se aplica en:
- `StorageFactory` → selecciona `S3StorageService` (MinIO/S3) o `LocalStorageService` según `STORAGE_BACKEND`.
- `NotificationFactory` → selecciona `NoopNotificationService` (dev) o un proveedor real cuando `OTP_ENABLED=true`.

### 3.2. Capas del sistema

```
app/
├── core/               Transversal: config, security, logging, exceptions, middleware
├── interfaces/         ABCs (contratos): IStorageService, INotificationService, IRepository[T]
├── factories/          Factory Method: StorageFactory, NotificationFactory
├── infrastructure/     Implementaciones concretas: S3Storage, LocalStorage, NoopNotification
├── models/             SQLModel (tablas DB): Tenant, User, Event, Session, Speaker, Registration
├── schemas/            Pydantic (request/response DTOs)
├── repositories/       Acceso a datos (BaseRepository genérico + específicos)
├── services/           Lógica de negocio pura (sin HTTP)
├── routers/            Capa HTTP: validar entrada, delegar a service, retornar DTO
├── dependencies.py     Contenedor de DI: get_db, get_current_user, require_roles(*roles)
└── main.py             Bootstrap: middlewares, exception handlers, routers, lifespan
```

### 3.3. Modelo de datos

```
Tenant ──< User          (1 tenant → N usuarios con rol)
Tenant ──< Event         (1 tenant → N eventos)
Tenant ──< Speaker       (1 tenant → N ponentes)
Event  ──< Session       (1 evento → N sesiones)
Session >── Speaker      (N sesiones → 1 ponente, opcional)
User   ──< EventRegistration >── Event   (N:M con estado)
User   ──< SessionRegistration >── Session (N:M)
```

### 3.4. Roles y permisos

| Rol | Gestión usuarios | Gestión eventos | Control sesiones | Registro asistentes |
|---|---|---|---|---|
| `ADMIN` | CRUD completo | CRUD todos | CRUD todos | Ver asistentes |
| `PROMOTOR` | — | CRUD propios | CRUD en eventos propios | Ver asistentes propios |
| `ASISTENTE` | CRUD perfil propio | Solo lectura | Solo lectura | Registrarse / Cancelar |

---

## 4. Flujo de Información

### 4.1. Registro y Autenticación

```mermaid
sequenceDiagram
    participant Client as Cliente REST
    participant Router as AuthRouter
    participant Service as AuthService
    participant TenantRepo as TenantRepository
    participant UserRepo as UserRepository
    participant Security as security.py (JWT + bcrypt)

    Client->>Router: POST /api/v1/auth/register (tenant_slug, email, password)
    Router->>Service: register(RegisterRequest)
    Service->>TenantRepo: get_by_slug(slug)
    TenantRepo-->>Service: None (slug libre)
    Service->>TenantRepo: create({slug, name, email})
    TenantRepo-->>Service: Tenant
    Service->>Security: hash_password(password)
    Security-->>Service: hashed_password
    Service->>UserRepo: create({tenant_id, email, hashed_password, role=ADMIN})
    UserRepo-->>Service: User
    Service->>Security: create_access_token({sub, tenant_id, role})
    Service->>Security: create_refresh_token({sub, tenant_id, role})
    Service-->>Router: TokenResponse
    Router-->>Client: 201 {access_token, refresh_token, token_type}

    note over Client,Security: Login sigue el mismo flujo omitiendo la creación de tenant
```

### 4.2. Registro a Evento

```mermaid
sequenceDiagram
    participant Client as Cliente REST (Asistente)
    participant MW as RequestContextMiddleware
    participant Guard as require_roles(ASISTENTE)
    participant Router as EventsRouter
    participant RegSvc as RegistrationService
    participant EventRepo as EventRepository
    participant RegRepo as EventRegistrationRepository
    participant Notif as INotificationService

    Client->>MW: POST /api/v1/events/{id}/register (Bearer token)
    MW->>MW: Genera request_id UUID, bind contextvars
    MW->>Guard: Decodifica JWT → valida rol ASISTENTE
    Guard-->>Router: current_user
    Router->>RegSvc: register_to_event(user_id, event_id, tenant_id)
    RegSvc->>EventRepo: get_by_id(event_id)
    EventRepo-->>RegSvc: Event (status=PUBLISHED)
    RegSvc->>RegSvc: Valida status PUBLISHED / FULL
    RegSvc->>RegRepo: get_by_user_and_event(user_id, event_id)
    RegRepo-->>RegSvc: None (sin registro previo)
    RegSvc->>RegRepo: create({user_id, event_id, status=CONFIRMED})
    RegRepo-->>RegSvc: EventRegistration
    RegSvc->>EventRepo: increment_registrations(event_id)
    note over EventRepo: Si current == max → status = FULL
    RegSvc->>Notif: send_event_confirmation(email, name, title)
    Notif-->>RegSvc: (noop en dev)
    RegSvc-->>Router: EventRegistration
    Router-->>Client: 201 {id, status: "confirmed", ...}
```

---

## 5. Especificación del API

Documentación interactiva disponible en `http://localhost:8000/docs` (Swagger UI) y `http://localhost:8000/redoc` una vez levantado el servidor.

### 5.1. Autenticación

**`POST /api/v1/auth/register`** — Crea un nuevo tenant con su usuario administrador.

```json
// Request
{
  "tenant_slug": "mi-empresa",
  "tenant_name": "Mi Empresa SAS",
  "full_name": "Juan Patino",
  "email": "juan@miempresa.com",
  "password": "Segura1234"
}

// Response 201
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

**`POST /api/v1/auth/login`** — Autenticación por email y contraseña.

```json
// Request
{
  "tenant_slug": "mi-empresa",
  "email": "juan@miempresa.com",
  "password": "Segura1234"
}
```

**`POST /api/v1/auth/refresh`** — Renueva el access token.

```json
{ "refresh_token": "eyJ..." }
```

**`GET /api/v1/auth/me`** — Perfil del usuario autenticado. Requiere `Authorization: Bearer <token>`.

### 5.2. Eventos

| Método | Endpoint | Rol mínimo | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/events/` | Todos | Listar con búsqueda `?q=` y paginación |
| `POST` | `/api/v1/events/` | ADMIN, PROMOTOR | Crear evento |
| `GET` | `/api/v1/events/{id}` | Todos | Detalle de evento |
| `PUT` | `/api/v1/events/{id}` | ADMIN, PROMOTOR dueño | Actualizar evento |
| `DELETE` | `/api/v1/events/{id}` | ADMIN, PROMOTOR dueño | Cancelar evento (soft) |
| `POST` | `/api/v1/events/{id}/image` | ADMIN, PROMOTOR | Subir imagen (multipart) |
| `POST` | `/api/v1/events/{id}/register` | ASISTENTE | Registrarse al evento |
| `DELETE` | `/api/v1/events/{id}/register` | ASISTENTE | Cancelar inscripción |
| `GET` | `/api/v1/events/{id}/attendees` | ADMIN, PROMOTOR | Listar asistentes confirmados |
| `GET` | `/api/v1/events/my-registrations` | ASISTENTE | Ver mis inscripciones |

**Ejemplo — crear evento:**

```json
// POST /api/v1/events/
{
  "title": "Festival de Innovación 2025",
  "description": "Conferencias y talleres sobre tecnología emergente.",
  "location": "Centro de Convenciones, Bogotá",
  "start_date": "2025-09-15T09:00:00Z",
  "end_date": "2025-09-15T18:00:00Z",
  "max_capacity": 500,
  "tags": "tech,innovacion,ia"
}

// Response 201
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "tenant_id": "...",
  "organizer_id": "...",
  "title": "Festival de Innovación 2025",
  "status": "draft",
  "current_registrations": 0,
  "available_capacity": 500,
  ...
}
```

**Estados del evento y transiciones válidas:**

```
DRAFT ──────────► PUBLISHED ──► FULL (automático al llenarse)
  │                   │
  └──────────────────►└──► CANCELLED
                            FINISHED (automático al pasar end_date)
```

### 5.3. Sesiones

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/v1/events/{id}/sessions/` | Listar sesiones del evento |
| `POST` | `/api/v1/events/{id}/sessions/` | Crear sesión |
| `GET` | `/api/v1/events/{id}/sessions/{sid}` | Detalle de sesión |
| `PUT` | `/api/v1/events/{id}/sessions/{sid}` | Actualizar sesión |
| `DELETE` | `/api/v1/events/{id}/sessions/{sid}` | Eliminar sesión |

**Validaciones de negocio aplicadas en `SessionService`:**
- `start_time` y `end_time` deben estar dentro del rango del evento padre.
- No puede haber solapamiento de horario en la misma sala (`room`) del mismo evento.
- La capacidad de la sesión no puede superar la del evento.

### 5.4. Formato estándar de errores

Todos los errores retornan este envelope, facilitando el parsing del cliente:

```json
{
  "error_code": "EVENT_FULL",
  "message": "El evento no tiene cupos disponibles",
  "details": { "event_id": "3fa85f64-..." },
  "request_id": "a1b2c3d4-e5f6-..."
}
```

| error_code | HTTP | Origen |
|---|---|---|
| `INVALID_CREDENTIALS` | 401 | Login con credenciales incorrectas |
| `TOKEN_EXPIRED` | 401 | Access token expirado |
| `INSUFFICIENT_PERMISSIONS` | 403 | Rol insuficiente para la operación |
| `NOT_FOUND` | 404 | Recurso no encontrado en el tenant |
| `ALREADY_EXISTS` | 409 | Tenant slug o email duplicado |
| `EVENT_FULL` | 422 | Intento de registro en evento lleno |
| `EVENT_NOT_PUBLISHED` | 422 | Registro en evento no publicado |
| `ALREADY_REGISTERED` | 422 | Usuario ya inscrito al evento |
| `SCHEDULE_CONFLICT` | 422 | Solapamiento de horario entre sesiones |
| `FILE_TYPE_NOT_ALLOWED` | 422 | Extensión de archivo no permitida |
| `FILE_SIZE_EXCEEDED` | 422 | Archivo supera el límite configurado |

---

## 6. Diagrama de Clases

```mermaid
classDiagram
    direction TB

    %% ─── CORE ───────────────────────────────────────────────────────────────
    namespace Core {
        class Settings {
            <<pydantic-settings>>
            +APP_ENV: str
            +DATABASE_URL: str
            +JWT_SECRET_KEY: str
            +STORAGE_BACKEND: str
            +BCRYPT_ROUNDS: int
            +CORS_ORIGINS_LIST: list[str]
        }
        class AppException {
            +status_code: int
            +error_code: str
            +message: str
            +details: dict
        }
        class security {
            <<module>>
            +hash_password(pwd) str
            +verify_password(plain, hashed) bool
            +create_access_token(data) str
            +decode_token(token, type) dict
        }
    }

    %% ─── INTERFACES (ABCs) ──────────────────────────────────────────────────
    namespace Interfaces {
        class IStorageService {
            <<ABC>>
            +upload(file, filename, bucket, ct) str
            +delete(filename, bucket) None
            +get_url(filename, bucket) str
            +ensure_bucket(bucket) None
        }
        class INotificationService {
            <<ABC>>
            +send_welcome(email, name) None
            +send_otp(email, code) None
            +send_event_confirmation(email, name, title) None
        }
        class IRepository {
            <<ABC Generic T>>
            +get_by_id(id) T
            +get_all(offset, limit, filters) list[T]
            +create(data) T
            +update(id, data) T
            +delete(id) bool
            +count(filters) int
        }
    }

    %% ─── FACTORIES ──────────────────────────────────────────────────────────
    namespace Factories {
        class StorageFactory {
            <<Factory Method>>
            +create() IStorageService
        }
        class NotificationFactory {
            <<Factory Method>>
            +create() INotificationService
        }
    }

    %% ─── MODELS ─────────────────────────────────────────────────────────────
    namespace Models {
        class Tenant {
            +slug: str
            +name: str
            +email: str
            +is_active: bool
        }
        class User {
            +tenant_id: UUID
            +email: str
            +hashed_password: str
            +role: UserRole
            +is_verified: bool
        }
        class Event {
            +tenant_id: UUID
            +organizer_id: UUID
            +title: str
            +status: EventStatus
            +max_capacity: int
            +current_registrations: int
        }
        class Session {
            +event_id: UUID
            +speaker_id: UUID
            +start_time: datetime
            +end_time: datetime
            +room: str
        }
        class Speaker {
            +tenant_id: UUID
            +name: str
            +bio: str
        }
        class EventRegistration {
            +user_id: UUID
            +event_id: UUID
            +status: RegistrationStatus
        }
    }

    %% ─── SERVICES ───────────────────────────────────────────────────────────
    namespace Services {
        class AuthService {
            -UserRepository
            -TenantRepository
            +register(data) TokenResponse
            +login(data) TokenResponse
            +refresh(token) TokenResponse
        }
        class EventService {
            -EventRepository
            +search(tenant_id, params) list[Event]
            +create(tenant_id, organizer_id, data) Event
            +update(event_id, ...) Event
        }
        class RegistrationService {
            -EventRepository
            -EventRegistrationRepository
            -INotificationService
            +register_to_event(...) EventRegistration
            +cancel_registration(...) None
        }
        class SessionService {
            -SessionRepository
            -EventRepository
            +create(event_id, ...) Session
            +_validate_no_overlap(...) None
        }
    }

    %% ─── RELACIONES ─────────────────────────────────────────────────────────
    StorageFactory ..> IStorageService : crea
    NotificationFactory ..> INotificationService : crea
    IRepository <|-- BaseRepository : implementa
    BaseRepository <|-- UserRepository : extiende
    BaseRepository <|-- EventRepository : extiende
    BaseRepository <|-- SessionRepository : extiende

    Tenant "1" *-- "N" User
    Tenant "1" *-- "N" Event
    Event "1" *-- "N" Session
    Session "0..1" --> Speaker
    User "1" *-- "N" EventRegistration
    Event "1" *-- "N" EventRegistration

    AuthService --> UserRepository
    EventService --> EventRepository
    RegistrationService --> EventRepository
    RegistrationService --> INotificationService
    SessionService --> SessionRepository
```

---

## 7. Configuración y Entorno

Todas las variables se declaran en `backend/.env` (derivado de `.env.example`). **Cero valores hardcodeados** en el código fuente.

### Variables requeridas

| Variable | Descripción | Ejemplo |
|---|---|---|
| `APP_SECRET_KEY` | Llave aleatoria de la app | `openssl rand -hex 32` |
| `DB_HOST` | Host PostgreSQL | `localhost` |
| `DB_NAME` | Nombre de la base de datos | `mis_eventos` |
| `DB_USER` | Usuario PostgreSQL | `mis_eventos_user` |
| `DB_PASSWORD` | Contraseña PostgreSQL | `(strong password)` |
| `JWT_SECRET_KEY` | Firma de tokens JWT | `openssl rand -hex 64` |
| `STORAGE_ACCESS_KEY` | Usuario MinIO / AWS Access Key ID | `minio_user` |
| `STORAGE_SECRET_KEY` | Contraseña MinIO / AWS Secret Key | `(strong password)` |

### Variables de comportamiento

| Variable | Default | Opciones |
|---|---|---|
| `APP_ENV` | `development` | `development \| testing \| production` |
| `STORAGE_BACKEND` | `minio` | `minio \| s3 \| local` |
| `LOG_FORMAT` | `text` | `text \| json` |
| `LOG_LEVEL` | `DEBUG` | `DEBUG \| INFO \| WARNING \| ERROR` |
| `OTP_ENABLED` | `false` | `true \| false` |
| `DB_ECHO_SQL` | `false` | `true` solo en debug profundo |

> Para producción con AWS S3: cambiar `STORAGE_BACKEND=s3` y `STORAGE_ENDPOINT_URL` al endpoint regional de S3. **Cero cambios en el código.**

---

## 8. Logging

El sistema usa **structlog** con salida JSON (producción) o texto coloreado (desarrollo). Cada request recibe un `request_id` UUID único generado por `RequestContextMiddleware`, propagado en los logs y en el header de respuesta `X-Request-ID`.

**Contexto automático en cada log:**

```json
{
  "timestamp": "2025-09-15T14:32:01.123Z",
  "level": "info",
  "event": "event_registration_confirmed",
  "request_id": "a1b2c3d4-e5f6-...",
  "tenant_id": "3fa85f64-...",
  "user_id": "9d4c1a2b-...",
  "user_role": "asistente",
  "method": "POST",
  "path": "/api/v1/events/abc123/register",
  "duration_ms": 48.3
}
```

---

## 9. Pruebas Unitarias

### 9.1. Estrategia de testing

Los tests usan **SQLite en memoria** (`aiosqlite`) como base de datos, eliminando dependencia de PostgreSQL o Docker en el pipeline de CI. El cliente HTTP se inyecta vía `ASGITransport` de httpx, probando la pila completa de FastAPI sin levantar un servidor real.

| Archivo | Componente bajo prueba | Estrategia |
|---|---|---|
| `test_auth.py` | `AuthService` + `AuthRouter` | Cliente HTTP completo, fixtures de tenant y usuario |
| `test_events.py` | `EventService` + `EventsRouter` | Cliente HTTP + aserciones sobre reglas de negocio |
| `test_registrations.py` | `RegistrationService` + `EventsRouter` | Cliente HTTP + estado directo en DB vía fixture |

### 9.2. Inventario de tests

#### `test_auth.py` — 8 tests

| Test | Escenario | Verificación |
|---|---|---|
| `test_register_new_tenant` | Registro exitoso | HTTP 201, access + refresh token presentes |
| `test_register_duplicate_tenant_fails` | Slug ya registrado | HTTP 409, `error_code: ALREADY_EXISTS` |
| `test_login_success` | Credenciales correctas | HTTP 200, access token presente |
| `test_login_wrong_password` | Contraseña incorrecta | HTTP 401, `error_code: INVALID_CREDENTIALS` |
| `test_login_unknown_tenant` | Tenant inexistente | HTTP 401 |
| `test_me_authenticated` | Token válido | HTTP 200, email y rol correctos |
| `test_me_unauthenticated` | Sin token | HTTP 403 |
| `test_refresh_token` | Refresh token válido | HTTP 200, nuevo access token |
| `test_password_too_short` | Password < 8 chars | HTTP 422 (validación Pydantic) |

#### `test_events.py` — 6 tests

| Test | Escenario | Verificación |
|---|---|---|
| `test_create_event_as_promotor` | Promotor crea evento | HTTP 201, status=draft |
| `test_asistente_cannot_create_event` | Asistente intenta crear | HTTP 403 |
| `test_list_events` | Listado paginado | HTTP 200, keys `items` y `total` |
| `test_search_event_by_name` | Búsqueda parcial por título | HTTP 200, resultado filtrado |
| `test_end_date_before_start_date_fails` | end_date < start_date | HTTP 422 |
| `test_get_event_detail` | Detalle de evento creado | HTTP 200, id correcto |
| `test_update_event_as_owner` | Promotor actualiza su evento | HTTP 200, título actualizado |

#### `test_registrations.py` — 6 tests

| Test | Escenario | Verificación |
|---|---|---|
| `test_asistente_registers_to_event` | Registro exitoso en evento publicado | HTTP 201, status=confirmed |
| `test_double_registration_fails` | Doble inscripción | HTTP 422, `ALREADY_REGISTERED` |
| `test_cancel_registration` | Cancelar inscripción existente | HTTP 204 |
| `test_register_to_draft_event_fails` | Registro en evento DRAFT | HTTP 422, `EVENT_NOT_PUBLISHED` |
| `test_my_registrations` | Listar propias inscripciones | HTTP 200, al menos 1 resultado |
| `test_admin_can_see_attendees` | Admin consulta asistentes | HTTP 200, lista no vacía |

### 9.3. Ejecución

```bash
# Instalar dependencias de dev
poetry install
# o: pip install -r requirements-dev.txt

# Correr toda la suite con reporte de cobertura
poetry run pytest

# Correr un archivo específico
poetry run pytest tests/test_auth.py -v

# Solo reporte de cobertura HTML
poetry run pytest --cov-report=html
# Abrir: htmlcov/index.html
```

### 9.4. Cobertura por componente

| Componente | Archivos de test | Líneas cubiertas |
|---|---|---|
| `AuthService` + `AuthRouter` | `test_auth.py` | register, login, refresh, me — completo |
| `EventService` + `EventsRouter` | `test_events.py` | create, list, search, update — flujos OK + error |
| `RegistrationService` | `test_registrations.py` | register, cancel, double-register, draft event |
| `Core exceptions` | Todos | Cubiertos indirectamente vía HTTP responses |
| `BaseRepository` | Todos | Cubiertos indirectamente vía fixtures de DB |

---

## 10. Despliegue Local

### 10.1. Prerrequisitos

- Docker Desktop ≥ 4.x
- Python 3.12 (solo para desarrollo sin Docker)
- Poetry ≥ 1.8 (solo para desarrollo sin Docker)

### 10.2. Levantar con Docker Compose (recomendado)

```bash
# 1. Clonar variables de entorno y completar con valores reales
cp backend/.env.example backend/.env

# 2. Levantar todos los servicios (postgres + minio + backend)
docker compose up -d --build

# 3. Ejecutar migraciones (primera vez o tras cambios de modelo)
docker compose exec backend alembic upgrade head

# 4. Verificar estado
curl http://localhost:8000/health
```

Servicios disponibles:

| Servicio | URL | Notas |
|---|---|---|
| Frontend SPA | `http://localhost:3000` | React + nginx |
| Backend API | `http://localhost:8000` | FastAPI |
| Swagger UI | `http://localhost:8000/docs` | Documentación interactiva |
| ReDoc | `http://localhost:8000/redoc` | Documentación alternativa |
| MinIO Console | `http://localhost:9001` | GUI de gestión de storage |
| PostgreSQL | `localhost:5432` | Accesible desde el host |

### 10.3. Desarrollo local sin Docker

```bash
cd backend

# Instalar dependencias
poetry install

# Configurar variables (requiere PostgreSQL y MinIO corriendo)
cp .env.example .env

# Ejecutar migraciones
poetry run alembic upgrade head

# Levantar servidor en modo reload
poetry run fastapi dev app/main.py

# En otra terminal: correr tests
poetry run pytest
```

### 10.4. Gestión de migraciones (Alembic)

```bash
# Generar migración automática tras cambiar un modelo
poetry run alembic revision --autogenerate -m "descripcion_del_cambio"

# Aplicar migraciones pendientes
poetry run alembic upgrade head

# Revertir última migración
poetry run alembic downgrade -1

# Ver historial de migraciones
poetry run alembic history --verbose
```

### 10.5. Extensión del storage a S3 (producción)

```dotenv
# Solo cambiar estas 3 variables en .env — cero cambios de código
STORAGE_BACKEND=s3
STORAGE_ENDPOINT_URL=https://s3.amazonaws.com
STORAGE_REGION=us-east-1
STORAGE_ACCESS_KEY=<AWS_ACCESS_KEY_ID>
STORAGE_SECRET_KEY=<AWS_SECRET_ACCESS_KEY>
```

### 10.6. Activar OTP (futuro)

```dotenv
OTP_ENABLED=true
OTP_EXPIRE_MINUTES=10
OTP_LENGTH=6
```

Al activar `OTP_ENABLED=true`, `NotificationFactory` delegará a `NotificationFactory.create()` que lanzará `NotImplementedError` hasta que se implemente `SMTPNotificationService` o un proveedor equivalente (SendGrid, Twilio, etc.) y se registre en el factory.

---

## 11. Consideraciones de Escalabilidad

1. **Multi-tenancy por header**: El tenant se resuelve en `TenantMiddleware` antes de llegar a cualquier endpoint. Para escalar a subdominios (`empresa.misevento.com`), basta modificar el middleware — sin impacto en services ni repositories.

2. **Pool de conexiones async**: El engine de SQLAlchemy está configurado con `pool_size` y `max_overflow` desde env, evitando saturación de conexiones bajo carga.

3. **Storage desacoplado**: La interfaz `IStorageService` permite migrar a cualquier backend (S3, GCS, Azure Blob) implementando la ABC e indicándolo en `StorageFactory`, sin afectar ninguna otra capa.

4. **Logging estructurado (JSON)**: En producción (`LOG_FORMAT=json`), los logs son directamente ingestables por Datadog, CloudWatch, ELK o cualquier agregador compatible con JSON.

5. **Paginación obligatoria**: Todos los endpoints de listado tienen `limit` máximo configurable (`PAGINATION_MAX_SIZE`) para evitar respuestas sin límite.

6. **CORS configurable**: `CORS_ORIGINS` acepta una lista CSV de orígenes permitidos. Para producción con dominio propio, solo actualizar esta variable. El backend ya sirve los headers necesarios para que el browser consuma la API directamente desde el frontend (sin proxy).

7. **Colección Postman**: `postman/mis-eventos.postman_collection.json` + `postman/mis-eventos.postman_environment.json` cubren el 100% de los endpoints. Útil para QA, staging y onboarding de integradores externos.