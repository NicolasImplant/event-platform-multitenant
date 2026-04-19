# Mis Eventos

Plataforma multi-tenant para gestión de eventos, sesiones, ponentes y asistentes. Organización completa del ciclo de vida de un evento: creación, publicación, inscripción y seguimiento de asistentes.

---

## Arquitectura General

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
│          React 18 + Vite + TanStack Query + Zustand         │
│                   http://localhost:3000                      │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP/REST  Bearer JWT + X-Tenant-ID
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  FastAPI Backend                             │
│        Python 3.12 · SQLModel · asyncpg · structlog         │
│                   http://localhost:8000                      │
└──────────┬──────────────────────────────────┬───────────────┘
           │ asyncpg                           │ aioboto3
           ▼                                  ▼
┌──────────────────┐               ┌──────────────────────────┐
│   PostgreSQL 16  │               │   MinIO (S3-compatible)  │
│  localhost:5432  │               │  localhost:9000          │
└──────────────────┘               └──────────────────────────┘
```

**Multi-tenancy:** cada organización es un tenant aislado. El header `X-Tenant-ID` + el claim `tenant_id` del JWT garantizan que ningún tenant accede a datos de otro.

**Roles:**

| Rol | Descripción |
|-----|-------------|
| `ADMIN` | Control total del tenant: usuarios, eventos, sesiones, ponentes |
| `PROMOTOR` | Crea y gestiona sus propios eventos y sesiones |
| `ASISTENTE` | Consulta eventos públicos e inscripción |

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | React 18, TypeScript 5, Vite 5, Tailwind CSS 3, TanStack Query v5, Zustand v4, React Router v6, react-hook-form, zod |
| Backend | Python 3.12, FastAPI, SQLModel, asyncpg, Alembic, pydantic-settings, structlog, python-jose, passlib |
| Base de datos | PostgreSQL 16 |
| Storage | MinIO (local) / AWS S3 (producción) |
| Contenedores | Docker Compose |

---

## Prerrequisitos

- **Docker Desktop ≥ 4.x** (recomendado — levanta todo)
- Git

Para desarrollo local sin Docker: Python 3.12 + Poetry ≥ 1.8 + Node.js ≥ 18.

---

## Levantar el Proyecto

### 1. Variables de entorno

```bash
# Clonar el repo
git clone <url> mis-eventos && cd mis-eventos

# Copiar plantillas
cp backend/.env.example backend/.env
```

Editar `backend/.env` con valores reales. Los campos mínimos obligatorios:

```dotenv
APP_SECRET_KEY=<openssl rand -hex 32>
DB_PASSWORD=una_contraseña_segura
JWT_SECRET_KEY=<openssl rand -hex 64>
MINIO_ROOT_USER=minio_admin
MINIO_ROOT_PASSWORD=minio_password_segura
STORAGE_ACCESS_KEY=minio_admin
STORAGE_SECRET_KEY=minio_password_segura
```

Crear `frontend/.env` (una sola variable):

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

### 2. Levantar con Docker Compose

```bash
docker compose up -d --build
```

Esperar ~30 s hasta que todos los contenedores pasen al estado `healthy`:

```bash
docker compose ps
```

### 3. Verificar

| Servicio | URL |
|----------|-----|
| Frontend | http://localhost:3000 |
| API REST | http://localhost:8000/api/v1 |
| Swagger UI | http://localhost:8000/docs |
| MinIO Console | http://localhost:9001 |

```bash
# Health check del backend
curl http://localhost:8000/health
# → {"status":"ok","version":"0.1.0","env":"development"}
```

---

## Crear el Primer Usuario Administrador

El primer usuario **Admin** se crea al registrar la organización (tenant). No existe usuario por defecto — el primer registro también crea el tenant.

### Via frontend

1. Ir a **http://localhost:3000/register**
2. Completar el formulario:
   - **Identificador de organización** — slug único, solo minúsculas, números y guiones (`mi-empresa`)
   - **Nombre de la organización** — nombre legible
   - **Nombre completo** — nombre del administrador
   - **Email** y **Contraseña** (mínimo 8 caracteres)
3. Submit → redirige automáticamente al dashboard de eventos con sesión iniciada como `ADMIN`.

### Via API (curl)

```bash
curl -s -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "tenant_slug": "mi-empresa",
    "tenant_name": "Mi Empresa SAS",
    "full_name": "Juan Pérez",
    "email": "juan@miempresa.com",
    "password": "Admin1234!"
  }' | jq .
```

**Respuesta 201:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

---

## Crear Usuarios Adicionales (Promotor / Asistente)

Solo un usuario con rol `ADMIN` puede crear otros usuarios dentro de su tenant.

### Via frontend

1. Iniciar sesión en http://localhost:3000 como Admin.
2. Ir a **Usuarios** (menú superior, visible solo para Admins).
3. Click en **Nuevo usuario** → completar nombre, email, contraseña y rol (`Promotor` o `Asistente`).

### Via API (curl)

Primero obtener el token del Admin:

```bash
# Login
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"tenant_slug":"mi-empresa","email":"juan@miempresa.com","password":"Admin1234!"}' \
  | jq -r '.access_token')
```

**Crear Promotor:**

```bash
curl -s -X POST http://localhost:8000/api/v1/users/ \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: mi-empresa" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Ana Promotora",
    "email": "ana@miempresa.com",
    "password": "Promotor123!",
    "role": "promotor"
  }' | jq .
```

**Crear Asistente:**

```bash
curl -s -X POST http://localhost:8000/api/v1/users/ \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: mi-empresa" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Carlos Asistente",
    "email": "carlos@miempresa.com",
    "password": "Asistente123!",
    "role": "asistente"
  }' | jq .
```

**Respuesta 201:**
```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "tenant_id": "...",
  "email": "ana@miempresa.com",
  "full_name": "Ana Promotora",
  "role": "promotor",
  "is_active": true,
  "is_verified": false
}
```

---

## Flujo Básico de Uso

```
Admin registra organización
  └─► Admin crea Promotor y Asistentes
        └─► Promotor crea Evento (status: draft)
              └─► Promotor agrega Sesiones + Ponentes
                    └─► Promotor publica el Evento (status: published)
                          └─► Asistente se inscribe
                                └─► Admin/Promotor consulta lista de asistentes
```

---

## Colección Postman

Importar desde `postman/mis-eventos.postman_collection.json` y el entorno desde `postman/mis-eventos.postman_environment.json`. La colección cubre el 100% de los endpoints del API.

---

## Documentación Detallada

| Documento | Contenido |
|-----------|-----------|
| [backend/README.md](backend/README.md) | Arquitectura SOLID, modelo de datos, API completo, logging, tests, Alembic, escalabilidad |
| [frontend/README.md](frontend/README.md) | Arquitectura React, capas, gestión de estado, cliente HTTP, i18n, formularios, build |
| [TEST_PLAN.md](TEST_PLAN.md) | Plan de pruebas manual con curl — 43 casos en 10 módulos |

---

## Reset Completo del Entorno

```bash
# Elimina todos los contenedores y volúmenes (borra la BD y el storage)
docker compose down -v

# Volver a levantar desde cero
docker compose up -d --build
```
