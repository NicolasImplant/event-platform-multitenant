# Contratos Frontend — Mis Eventos

Contratos TypeScript generados **directamente desde el código fuente del backend**.
No se usó el OpenAPI generado — se trazó archivo por archivo.

## Archivos

| Archivo | Fuente en el backend | Contenido |
|---|---|---|
| `index.ts` | `app/schemas/`, `app/models/`, `app/core/exceptions.py` | Tipos, enums, interfaces, helpers |
| `http.ts` | `app/core/middleware.py`, `app/core/security.py` | Cliente HTTP con JWT, refresh, error handling |
| `services.ts` | `app/routers/` | Un objeto de servicio por router |

## Trazabilidad exacta

### Enums
```
UserRole      ← app/models/user.py      UserRole(StrEnum)
EventStatus   ← app/models/event.py     EventStatus(StrEnum)
RegistrationStatus ← app/models/registration.py  RegistrationStatus(StrEnum)
```

### Error codes
```
ErrorCode ← app/core/exceptions.py  (error_code en cada clase AppException)
ApiError  ← app/core/middleware.py  app_exception_handler() → JSONResponse body
```

### Tipos de request/response
```
RegisterRequest        ← app/schemas/auth.py      RegisterRequest
LoginRequest           ← app/schemas/auth.py      LoginRequest
TokenResponse          ← app/schemas/auth.py      TokenResponse
CurrentUserResponse    ← app/schemas/auth.py      CurrentUserResponse
UserResponse           ← app/schemas/user.py      UserResponse
UserCreate             ← app/schemas/user.py      UserCreate
EventResponse          ← app/schemas/event.py     EventResponse
EventCreate            ← app/schemas/event.py     EventCreate
EventUpdate            ← app/schemas/event.py     EventUpdate
EventSearchParams      ← app/schemas/event.py     EventSearchParams
SessionResponse        ← app/schemas/session.py   SessionResponse
SessionCreate          ← app/schemas/session.py   SessionCreate
SpeakerResponse        ← app/schemas/speaker.py   SpeakerResponse
EventRegistrationResponse ← app/schemas/registration.py  EventRegistrationResponse
AttendeeResponse       ← app/schemas/registration.py  AttendeeResponse
PaginatedResponse<T>   ← app/schemas/common.py    PaginatedResponse[T]
```

### Comportamientos del cliente HTTP
```
Bearer token     ← app/dependencies.py      bearer_scheme = HTTPBearer()
X-Tenant-ID      ← app/core/middleware.py   TenantMiddleware
Refresh silencioso ← app/routers/auth.py   POST /auth/refresh
204 No Content   ← DELETE /events/{id}, DELETE /events/{id}/register, DELETE /users/{id}
Multipart upload ← app/routers/events.py   POST /events/{id}/image (UploadFile)
```

## Uso en Pinia stores

```typescript
// stores/auth.ts
import { authService } from '@/contracts/services'
import { tokenStorage, decodeJwtPayload } from '@/contracts/http'
import type { JwtPayload } from '@/contracts/index'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<CurrentUserResponse | null>(null)
  const token = ref<string | null>(tokenStorage.getAccess())

  async function login(creds: LoginRequest) {
    const res = await authService.login(creds)
    const payload = decodeJwtPayload<JwtPayload>(res.access_token)
    tokenStorage.set(res.access_token, res.refresh_token, creds.tenant_slug)
    token.value = res.access_token
    user.value = await authService.me()
  }

  return { user, token, login, logout }
})
```

```typescript
// stores/events.ts
import { eventService } from '@/contracts/services'
import { getErrorMessage } from '@/contracts/http'

export const useEventStore = defineStore('events', () => {
  const events = ref<EventResponse[]>([])
  const total = ref(0)
  const error = ref<string | null>(null)

  async function fetchEvents(params: EventSearchParams) {
    try {
      const res = await eventService.list(params)
      events.value = res.items
      total.value = res.total
    } catch (e) {
      error.value = getErrorMessage(e)
    }
  }

  return { events, total, error, fetchEvents }
})
```

## Variables de entorno necesarias

```env
# frontend/.env
VITE_API_BASE_URL=http://localhost:8000

# En producción con nginx proxy (elimina CORS):
VITE_API_BASE_URL=/api
```

El backend ya tiene `CORS_ORIGINS=http://localhost:3000,http://localhost:5173`
configurado en `.env.example`, por lo que el Vite dev server (puerto 5173)
funciona sin configuración adicional de CORS.

## Restricciones de archivos (desde el backend)

```typescript
// Estas constantes reflejan las variables en backend/.env.example
export const UPLOAD_CONSTRAINTS = {
  maxSizeMB: 5,                              // STORAGE_MAX_FILE_SIZE_MB
  allowedExtensions: ['jpg', 'jpeg', 'png', 'webp'], // STORAGE_ALLOWED_EXTENSIONS
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
}
```

## Notas de implementación

**IDs como string**: El backend retorna UUIDs como `str` en todos los schemas
(`id: str`, `tenant_id: str`, etc.). No se usa `UUID` en el frontend.

**Fechas**: El backend retorna `datetime` como ISO 8601. En el frontend usar
`new Date(event.start_date)` para formateo.

**Tags**: El campo `tags` del evento es un CSV (`"tech,innovacion,ia"`).
Usar `parseTags(event.tags)` del contrato para obtener un array.

**my-registrations vs /{id}**: El endpoint `/events/my-registrations` debe
registrarse antes de `/events/:id` en Vue Router para evitar que "my-registrations"
sea interpretado como un ID.
