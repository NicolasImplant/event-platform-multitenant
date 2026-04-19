# Plan de Pruebas — Mis Eventos

Guía de pruebas ordenada y aislable. Cada sección puede ejecutarse de forma independiente.  
Las pruebas de API usan `curl`. Las variables `TOKEN`, `TENANT`, `EVENT_ID`, etc. se capturan
a lo largo del flujo para encadenar requests sin copiar valores manualmente.

---

## Requisitos previos

```bash
# Stack levantado y saludable
docker compose up -d --build
docker compose ps        # todos en estado "healthy" o "running"

# Herramientas necesarias
curl --version           # incluido en macOS/Linux; en Windows usar Git Bash o WSL
# jq opcional pero recomendado para leer JSON con formato
```

**URLs base**

| Servicio       | URL                              |
|----------------|----------------------------------|
| Frontend       | http://localhost:3000            |
| Backend API    | http://localhost:8000/api/v1     |
| Swagger UI     | http://localhost:8000/docs       |
| MinIO Console  | http://localhost:9001            |

---

## Variables de entorno para el flujo de pruebas

Copia y pega estas líneas en tu terminal antes de empezar.  
Se irán sobrescribiendo a medida que avances en las pruebas.

```bash
BASE="http://localhost:8000/api/v1"
TOKEN=""
TENANT=""
EVENT_ID=""
SESSION_ID=""
SPEAKER_ID=""
USER_ID=""
```

---

## Módulo 1 — Autenticación

### T-01 · Registrar organización (tenant + admin)

```bash
curl -s -X POST "$BASE/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "tenant_slug": "prueba-org",
    "tenant_name": "Organización de Prueba",
    "full_name": "Admin Prueba",
    "email": "admin@prueba.com",
    "password": "Admin1234!"
  }' | jq .
```

**Esperado:** `201` con `access_token` y `refresh_token`  
**Fallo conocido:** `409 ALREADY_EXISTS` → el slug ya está en uso, cambia `tenant_slug`

---

### T-02 · Login

```bash
RESPONSE=$(curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "tenant_slug": "prueba-org",
    "email": "admin@prueba.com",
    "password": "Admin1234!"
  }')

echo $RESPONSE | jq .

# Guardar token y tenant para el resto de pruebas
TOKEN=$(echo $RESPONSE | jq -r '.access_token')
TENANT="prueba-org"
echo "TOKEN capturado: ${TOKEN:0:40}..."
```

**Esperado:** `200` con tokens  
**Fallo conocido:** `401 INVALID_CREDENTIALS` → verifica que `tenant_slug` sea exacto (solo minúsculas/números/guiones) y que la contraseña sea correcta

---

### T-03 · Obtener usuario autenticado

```bash
curl -s "$BASE/auth/me" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con `id`, `email`, `role: "ADMIN"`, `tenant_id`

---

### T-04 · Refresh token

```bash
REFRESH=$(curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"tenant_slug":"prueba-org","email":"admin@prueba.com","password":"Admin1234!"}' \
  | jq -r '.refresh_token')

curl -s -X POST "$BASE/auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{\"refresh_token\": \"$REFRESH\"}" | jq .
```

**Esperado:** `200` con nuevo `access_token`

---

### T-05 · Error — login con contraseña incorrecta

```bash
curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"tenant_slug":"prueba-org","email":"admin@prueba.com","password":"INCORRECTA"}' | jq .
```

**Esperado:** `401` con `error_code: "INVALID_CREDENTIALS"`

---

### T-06 · Error — registro con slug duplicado

```bash
curl -s -X POST "$BASE/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "tenant_slug": "prueba-org",
    "tenant_name": "Otro intento",
    "full_name": "Duplicado",
    "email": "otro@prueba.com",
    "password": "Admin1234!"
  }' | jq .
```

**Esperado:** `409` con `error_code: "ALREADY_EXISTS"`

---

## Módulo 2 — Usuarios

> Todos los endpoints de usuarios requieren rol **ADMIN**.

### T-07 · Crear usuario Promotor

```bash
RESPONSE=$(curl -s -X POST "$BASE/users/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "promotor@prueba.com",
    "password": "Promotor123!",
    "full_name": "Juan Promotor",
    "role": "PROMOTOR"
  }')

echo $RESPONSE | jq .
USER_ID=$(echo $RESPONSE | jq -r '.id')
echo "USER_ID: $USER_ID"
```

**Esperado:** `201` con `role: "PROMOTOR"`

---

### T-08 · Crear usuario Asistente

```bash
curl -s -X POST "$BASE/users/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "asistente@prueba.com",
    "password": "Asistente123!",
    "full_name": "Ana Asistente",
    "role": "ASISTENTE"
  }' | jq .
```

**Esperado:** `201` con `role: "ASISTENTE"`

---

### T-09 · Listar usuarios del tenant

```bash
curl -s "$BASE/users/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con lista paginada; debe incluir admin, promotor y asistente

---

### T-10 · Obtener usuario por ID

```bash
curl -s "$BASE/users/$USER_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con datos del promotor

---

### T-11 · Actualizar perfil propio

```bash
curl -s -X PUT "$BASE/users/me" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{"full_name": "Admin Prueba Actualizado"}' | jq .
```

**Esperado:** `200` con `full_name` actualizado

---

### T-12 · Error — acceso a usuarios sin ser Admin

```bash
# Login como asistente
TOKEN_ASISTENTE=$(curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"tenant_slug":"prueba-org","email":"asistente@prueba.com","password":"Asistente123!"}' \
  | jq -r '.access_token')

curl -s "$BASE/users/" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `403` con `error_code: "INSUFFICIENT_PERMISSIONS"`

---

## Módulo 3 — Ponentes (Speakers)

> Requieren rol **ADMIN** o **PROMOTOR**.

### T-13 · Crear ponente

```bash
# Asegúrate de tener TOKEN de admin o promotor
RESPONSE=$(curl -s -X POST "$BASE/speakers/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Dra. María García",
    "bio": "Experta en inteligencia artificial y machine learning.",
    "email": "maria.garcia@ejemplo.com"
  }')

echo $RESPONSE | jq .
SPEAKER_ID=$(echo $RESPONSE | jq -r '.id')
echo "SPEAKER_ID: $SPEAKER_ID"
```

**Esperado:** `201` con `id`, `name`, `bio`

---

### T-14 · Listar ponentes

```bash
curl -s "$BASE/speakers/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con array de ponentes del tenant

---

### T-15 · Actualizar ponente

```bash
curl -s -X PUT "$BASE/speakers/$SPEAKER_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{"bio": "Experta en IA, ML y visión por computadora. 15 años de experiencia."}' | jq .
```

**Esperado:** `200` con `bio` actualizado

---

### T-16 · Subir foto de ponente

> Necesitas una imagen JPG/PNG local de menos de 5 MB.

```bash
curl -s -X POST "$BASE/speakers/$SPEAKER_ID/photo" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -F "file=@/ruta/a/foto.jpg" | jq .
```

**Esperado:** `200` con `photo_url` apuntando a MinIO (http://localhost:9000/speakers/...)  
**Verificar en MinIO Console:** http://localhost:9001 → bucket `speakers`

---

## Módulo 4 — Eventos

### T-17 · Crear evento (como Admin)

```bash
RESPONSE=$(curl -s -X POST "$BASE/events/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Conferencia de Tecnología 2026",
    "description": "El evento tech más importante del año.",
    "location": "Auditorio Principal, Bogotá",
    "start_date": "2026-06-15T09:00:00",
    "end_date": "2026-06-15T18:00:00",
    "max_capacity": 200,
    "tags": "tecnologia,ia,innovacion"
  }')

echo $RESPONSE | jq .
EVENT_ID=$(echo $RESPONSE | jq -r '.id')
echo "EVENT_ID: $EVENT_ID"
```

**Esperado:** `201` con `status: "draft"`, `available_capacity: 200`

---

### T-18 · Obtener detalle del evento

```bash
curl -s "$BASE/events/$EVENT_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con todos los campos del evento

---

### T-19 · Listar eventos con búsqueda y paginación

```bash
# Sin filtros
curl -s "$BASE/events/?offset=0&limit=10" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .

# Búsqueda por texto
curl -s "$BASE/events/?q=tecnologia" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .

# Filtro por estado
curl -s "$BASE/events/?status=draft" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con `total`, `items` y paginación correcta

---

### T-20 · Actualizar evento — publicar

```bash
curl -s -X PUT "$BASE/events/$EVENT_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{"status": "published", "description": "Descripción actualizada para el evento publicado."}' | jq .
```

**Esperado:** `200` con `status: "published"`

---

### T-21 · Subir imagen del evento

```bash
curl -s -X POST "$BASE/events/$EVENT_ID/image" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -F "file=@/ruta/a/imagen.jpg" | jq .
```

**Esperado:** `200` con `image_url` apuntando a MinIO  
**Verificar en MinIO Console:** http://localhost:9001 → bucket `events`

---

### T-22 · Error — asistente no puede crear eventos

```bash
curl -s -X POST "$BASE/events/" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Intento no autorizado",
    "location": "Ninguno",
    "start_date": "2026-07-01T09:00:00",
    "end_date": "2026-07-01T18:00:00",
    "max_capacity": 10
  }' | jq .
```

**Esperado:** `403 INSUFFICIENT_PERMISSIONS`

---

## Módulo 5 — Sesiones

### T-23 · Crear sesión en el evento

```bash
RESPONSE=$(curl -s -X POST "$BASE/events/$EVENT_ID/sessions/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d "{
    \"title\": \"Keynote: El futuro de la IA\",
    \"description\": \"Conferencia inaugural.\",
    \"room\": \"Sala A\",
    \"start_time\": \"2026-06-15T09:00:00\",
    \"end_time\": \"2026-06-15T10:30:00\",
    \"max_capacity\": 200,
    \"speaker_id\": \"$SPEAKER_ID\"
  }")

echo $RESPONSE | jq .
SESSION_ID=$(echo $RESPONSE | jq -r '.id')
echo "SESSION_ID: $SESSION_ID"
```

**Esperado:** `201` con `speaker_id` asignado

---

### T-24 · Crear segunda sesión (para probar solapamiento)

```bash
curl -s -X POST "$BASE/events/$EVENT_ID/sessions/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Taller: Machine Learning práctico",
    "room": "Sala B",
    "start_time": "2026-06-15T11:00:00",
    "end_time": "2026-06-15T13:00:00",
    "max_capacity": 50
  }' | jq .
```

**Esperado:** `201` — no solapa con la sesión anterior

---

### T-25 · Error — sesión con horario solapado en la misma sala

```bash
curl -s -X POST "$BASE/events/$EVENT_ID/sessions/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Sesión que solapa",
    "room": "Sala A",
    "start_time": "2026-06-15T10:00:00",
    "end_time": "2026-06-15T11:30:00",
    "max_capacity": 50
  }' | jq .
```

**Esperado:** `409 SCHEDULE_CONFLICT`

---

### T-26 · Error — sesión fuera del rango del evento

```bash
curl -s -X POST "$BASE/events/$EVENT_ID/sessions/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Sesión fuera de rango",
    "room": "Sala C",
    "start_time": "2026-06-16T09:00:00",
    "end_time": "2026-06-16T10:00:00",
    "max_capacity": 30
  }' | jq .
```

**Esperado:** `422 SESSION_OUT_OF_RANGE`

---

### T-27 · Listar sesiones del evento

```bash
curl -s "$BASE/events/$EVENT_ID/sessions/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con array de sesiones

---

### T-28 · Actualizar sesión

```bash
curl -s -X PUT "$BASE/events/$EVENT_ID/sessions/$SESSION_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" \
  -H "Content-Type: application/json" \
  -d '{"description": "Conferencia inaugural actualizada. Cupos limitados."}' | jq .
```

**Esperado:** `200` con descripción actualizada

---

## Módulo 6 — Inscripciones a Eventos

> Solo usuarios con rol **ASISTENTE** pueden inscribirse.

### T-29 · Asistente se inscribe al evento

```bash
# Login como asistente (si no tienes TOKEN_ASISTENTE del T-12)
TOKEN_ASISTENTE=$(curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"tenant_slug":"prueba-org","email":"asistente@prueba.com","password":"Asistente123!"}' \
  | jq -r '.access_token')

curl -s -X POST "$BASE/events/$EVENT_ID/register" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `201` con `status: "confirmed"`  
**Requisito:** El evento debe estar en estado `published` (hecho en T-20)

---

### T-30 · Error — inscripción duplicada

```bash
curl -s -X POST "$BASE/events/$EVENT_ID/register" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `409 ALREADY_REGISTERED`

---

### T-31 · Admin consulta lista de asistentes

```bash
curl -s "$BASE/events/$EVENT_ID/attendees" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con el asistente registrado en T-29

---

### T-32 · Asistente consulta sus inscripciones

```bash
curl -s "$BASE/events/my-registrations" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `200` con el evento del T-29

---

### T-33 · Asistente cancela inscripción

```bash
curl -s -X DELETE "$BASE/events/$EVENT_ID/register" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT"

echo "Status: $?"   # 0 = OK
```

**Esperado:** `204 No Content`

---

### T-34 · Error — cancelar inscripción inexistente

```bash
curl -s -X DELETE "$BASE/events/$EVENT_ID/register" \
  -H "Authorization: Bearer $TOKEN_ASISTENTE" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `404 NOT_REGISTERED`

---

### T-35 · Error — Admin intenta inscribirse (rol no permitido)

```bash
curl -s -X POST "$BASE/events/$EVENT_ID/register" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" | jq .
```

**Esperado:** `403 INSUFFICIENT_PERMISSIONS` — solo ASISTENTE puede inscribirse

---

## Módulo 7 — Multi-tenancy (aislamiento)

### T-36 · Segundo tenant no ve datos del primero

```bash
# Registrar segundo tenant
TOKEN_ORG2=$(curl -s -X POST "$BASE/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "tenant_slug": "otra-org",
    "tenant_name": "Otra Organización",
    "full_name": "Admin Dos",
    "email": "admin@otra.com",
    "password": "Admin1234!"
  }' | jq -r '.access_token')

# Intentar listar eventos del primer tenant con el token del segundo
curl -s "$BASE/events/" \
  -H "Authorization: Bearer $TOKEN_ORG2" \
  -H "X-Tenant-ID: otra-org" | jq .
```

**Esperado:** `200` con lista vacía `[]` — no ve eventos de `prueba-org`

---

### T-37 · Token de un tenant rechazado en otro

```bash
# Token de org1 con header del tenant org2
curl -s "$BASE/events/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: otra-org" | jq .
```

**Esperado:** `401` o `403` — el middleware detecta la inconsistencia

---

## Módulo 8 — Eliminación y limpieza

### T-38 · Eliminar sesión

```bash
curl -s -X DELETE "$BASE/events/$EVENT_ID/sessions/$SESSION_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" -w "%{http_code}"
```

**Esperado:** `204`

---

### T-39 · Cancelar evento (soft delete)

```bash
curl -s -X DELETE "$BASE/events/$EVENT_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" -w "%{http_code}"
```

**Esperado:** `204`

---

### T-40 · Eliminar usuario

```bash
curl -s -X DELETE "$BASE/users/$USER_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Tenant-ID: $TENANT" -w "%{http_code}"
```

**Esperado:** `204`

---

## Módulo 9 — Verificación UI (Frontend)

Pruebas manuales en http://localhost:3000

| # | Acción | Esperado |
|---|--------|----------|
| UI-01 | Ir a `/register` y crear organización nueva | Redirige a `/events` con nombre en navbar |
| UI-02 | Cerrar sesión → ir a ruta protegida `/events` | Redirige a `/login` |
| UI-03 | Login con slug/email/contraseña correctos | Redirige a `/events` |
| UI-04 | Login con contraseña incorrecta | Error inline en el formulario |
| UI-05 | Registrar slug ya existente | Mensaje inline: *"Este identificador ya está en uso..."* |
| UI-06 | Listar eventos (como admin) | Grid/lista con los eventos creados |
| UI-07 | Abrir detalle de evento | Muestra descripción, fechas, sesiones, capacidad |
| UI-08 | Ir a `/my-registrations` como asistente | Lista de inscripciones |
| UI-09 | Recargar cualquier ruta (ej. `/events/uuid`) | No redirige a 404 — SPA fallback funciona |

---

## Módulo 10 — Infraestructura

### T-41 · Health check del backend

```bash
curl -s http://localhost:8000/health | jq .
```

**Esperado:** `{"status": "ok", "version": "0.1.0", "env": "development"}`

---

### T-42 · MinIO console accesible

Abrir http://localhost:9001  
**Credenciales:** `mis_eventos_minio` / `mis_eventos_minio_pass`  
**Verificar:** Buckets `events` y `speakers` existen (se crean en el primer upload)

---

### T-43 · Swagger UI accesible

Abrir http://localhost:8000/docs  
**Verificar:** Todos los módulos (Autenticación, Eventos, Sesiones, Ponentes, Usuarios) aparecen con sus endpoints

---

## Guía de diagnóstico rápido

| Síntoma | Causa probable | Solución |
|---------|---------------|----------|
| `401 INVALID_CREDENTIALS` en login | Slug, email o contraseña incorrectos | Consultar DB: `docker exec mis_eventos_db psql -U mis_eventos_user -d mis_eventos -c "SELECT email, slug FROM users u JOIN tenants t ON u.tenant_id=t.id;"` |
| `403 INSUFFICIENT_PERMISSIONS` | Rol del usuario no tiene acceso al endpoint | Revisar la tabla de roles más abajo |
| `409 ALREADY_EXISTS` en registro | Slug de tenant ya en uso | Usar un slug diferente |
| `409 SCHEDULE_CONFLICT` | Sesión solapa en misma sala | Ajustar horario o cambiar sala |
| `Failed to fetch dynamically imported module` | Browser cacheó `index.html` viejo | `Ctrl+Shift+R` |
| Backend unhealthy al levantar | `python:3.12-slim` sin curl | Ya corregido — usa `python -c urllib` |

### Tabla de roles y permisos

| Endpoint | ADMIN | PROMOTOR | ASISTENTE |
|----------|-------|----------|-----------|
| `POST /auth/register` | — | — | — |
| `GET /users/` | ✅ | ❌ | ❌ |
| `POST /users/` | ✅ | ❌ | ❌ |
| `POST /events/` | ✅ | ✅ | ❌ |
| `PUT /events/:id` | ✅ | ✅ (solo propio) | ❌ |
| `DELETE /events/:id` | ✅ | ✅ (solo propio) | ❌ |
| `POST /events/:id/register` | ❌ | ❌ | ✅ |
| `DELETE /events/:id/register` | ❌ | ❌ | ✅ |
| `GET /events/:id/attendees` | ✅ | ✅ | ❌ |
| `POST /speakers/` | ✅ | ✅ | ❌ |
| `POST /events/:id/sessions/` | ✅ | ✅ (solo propio evento) | ❌ |

---

## Reset completo del entorno de pruebas

Si necesitas empezar desde cero (eliminar todos los datos):

```bash
docker compose down -v          # baja contenedores Y elimina volúmenes
docker compose up -d --build    # vuelve a levantar con BD limpia
```

> ⚠️ `down -v` elimina permanentemente todos los datos de PostgreSQL y MinIO.
