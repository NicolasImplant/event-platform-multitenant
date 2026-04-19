# Mis Eventos — Frontend

SPA React para la plataforma de gestión de eventos. Implementa el patrón **Container/Presentational** con separación estricta de capas: páginas, hooks, servicios y componentes son responsabilidades independientes.

---

## 1. Stack Tecnológico

| Categoría | Librería | Versión |
|-----------|---------|---------|
| Framework | React | 18.3 |
| Lenguaje | TypeScript | 5.4 (strict) |
| Bundler | Vite | 5.2 |
| Estilos | Tailwind CSS | 3.4 |
| Routing | React Router | v6 |
| Server state | TanStack Query | v5 |
| Client state | Zustand | v4 (persistido) |
| Formularios | react-hook-form + zod | 7.x / 3.x |
| HTTP | fetch nativo (cliente propio) | — |
| i18n | react-i18next | 14.x |
| Notificaciones | react-hot-toast | 2.x |
| Observabilidad | @sentry/react | 7.x (condicional) |
| Tests | Vitest + Testing Library | 1.x |
| Storybook | Storybook | 8.x |

---

## 2. Arquitectura

### 2.1. Patrón Container / Presentational

```
pages/          → Containers: orquestan datos y estado, no contienen HTML semántico propio
hooks/          → Lógica de negocio: queries, mutations, efectos secundarios
services/       → Capa HTTP: agnóstica de UI, un objeto por router del backend
components/     → Presentacionales: reciben props, no llaman a servicios
store/          → Estado global Zustand: auth y UI únicamente
types/          → Contratos TypeScript espejo del backend (sin generación automática)
constants/      → Cero hardcoding: rutas, endpoints, límites de upload
i18n/locales/   → Todos los textos visibles; ningún string en JSX
```

### 2.2. Flujo de datos

```
Usuario
  │
  ▼
Page (container)
  │  llama
  ▼
Hook (useQuery / useMutation via TanStack Query)
  │  llama
  ▼
Service (eventService, userService…)
  │  llama
  ▼
api.get / api.post / api.upload (http.ts)
  │  añade Bearer + X-Tenant-ID
  │  refresco silencioso si token expirado
  ▼
FastAPI Backend (/api/v1)
  │
  ▼
Hook recibe datos → Page los pasa como props
  │
  ▼
Componente presentacional renderiza
```

### 2.3. Gestión de estado

| Tipo de estado | Herramienta | Justificación |
|----------------|------------|---------------|
| Datos del servidor | TanStack Query | Cache, invalidación, stale-while-revalidate automático |
| Sesión de usuario | Zustand + `persist` | Sobrevive a F5; se sincroniza tras `updateProfile` |
| UI transient | `useState` local | Modales, formularios, paginación — no necesitan salir del componente |

El store de auth (`auth.store.ts`) persiste solo `user` e `isAuthenticated`. Los tokens se almacenan separadamente en `localStorage` bajo claves definidas en `constants/storage.ts`.

---

## 3. Estructura de Directorios

```
src/
├── App.tsx                    Router principal (createBrowserRouter), lazy loading por página
├── main.tsx                   Bootstrap: QueryClient, i18n, ErrorBoundary, Sentry, Toaster
│
├── pages/                     Containers — un archivo por ruta
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx
│   ├── EventsPage.tsx          Lista paginada con búsqueda/filtro + botón crear (Admin/Promotor)
│   ├── EventDetailPage.tsx     Detalle + inscripción (Asistente) + gestión sesiones/asistentes (Admin/Promotor)
│   ├── EventFormPage.tsx       Crear / editar evento con upload de imagen
│   ├── MyRegistrationsPage.tsx Inscripciones del usuario autenticado
│   ├── SpeakersPage.tsx        CRUD ponentes con upload de foto
│   ├── UsersPage.tsx           CRUD usuarios del tenant (Admin)
│   └── ProfilePage.tsx         Editar perfil propio
│
├── hooks/                     Lógica de negocio — un hook por dominio
│   ├── useAuth.ts              login, register, logout (mutations + navigate)
│   ├── useEvent.ts             useQuery: detalle de evento por ID
│   ├── useEvents.ts            useQuery: listado paginado con params
│   ├── useEventMutations.ts    useCreateEvent, useUpdateEvent, useDeleteEvent, useUploadEventImage
│   ├── useRegistration.ts      register, cancel (mutations + invalidación)
│   ├── useSessions.ts          useSessions + useCreateSession, useUpdateSession, useDeleteSession
│   ├── useSpeakers.ts          useSpeakers + useCreateSpeaker, useUpdateSpeaker, useUploadSpeakerPhoto
│   ├── useUsers.ts             useUsers + useCreateUser, useUpdateUser, useDeactivateUser
│   └── useProfile.ts          useProfile, useUpdateProfile (sincroniza Zustand)
│
├── services/
│   ├── http.ts                Cliente HTTP: fetch tipado, Bearer, X-Tenant-ID, refresh silencioso
│   └── index.ts               authService, eventService, sessionService, speakerService, userService
│
├── components/
│   ├── ui/                    Primitivos: Button, Input, Textarea, Select, Modal, Badge, Spinner, EmptyState, ErrorBoundary
│   ├── events/                EventCard, EventSearch, EventStatusBadge, SessionFormModal, AttendeesModal
│   ├── auth/                  LoginForm, RegisterForm
│   └── layout/                AppLayout, Navbar, ProtectedRoute
│
├── store/
│   ├── auth.store.ts          Zustand: user, isAuthenticated, setUser, clearAuth
│   └── ui.store.ts            Zustand: estado UI global (loading global, etc.)
│
├── types/
│   └── index.ts               Contratos TS espejo del backend: enums, interfaces, helpers, ApiException
│
├── constants/
│   ├── api.ts                 API_BASE_URL, UPLOAD_MAX_SIZE_BYTES, UPLOAD_ALLOWED_MIME_TYPES
│   ├── routes.ts              ROUTES const + getEventDetailPath, getEventEditPath
│   └── storage.ts             STORAGE_KEYS (localStorage)
│
└── i18n/
    ├── index.ts               Inicialización i18next (solo español)
    └── locales/
        └── es.json            Todos los textos de la UI en español
```

---

## 4. Cliente HTTP (`services/http.ts`)

El cliente es un wrapper sobre `fetch` que implementa:

- **Inyección automática** de `Authorization: Bearer <token>` y `X-Tenant-ID: <slug>` en cada request.
- **Refresco silencioso (singleton promise)**: si el access token está expirado (con margen de 30 s), llama a `POST /auth/refresh` antes de reintentar. Un solo refresco concurrente aunque haya N requests simultáneos.
- **`ApiException`**: clase tipada que envuelve el envelope de error del backend `{error_code, message, details, request_id}`. Permite `error.is('EVENT_FULL')` en los handlers.
- **`apiFetch<T>`**: función base que retorna `T` directamente o lanza `ApiException`. `204 No Content` retorna `undefined`.
- **`api.upload`**: construye `FormData` y omite `Content-Type` para que el browser envíe el boundary correcto.

```
Flujo de refresco:
token expirado → silentRefresh() → fetch /auth/refresh
                                      ├── OK: actualiza localStorage, reintenta el request original
                                      └── Error: tokenStorage.clear() + dispatchEvent('auth:expired')
```

El evento `auth:expired` es escuchado en `main.tsx` para redirigir al login cuando el refresh token también expira.

---

## 5. Gestión de Formularios

Todos los formularios usan **react-hook-form** con validación por esquema **zod**. El patrón aplicado:

```typescript
const schema = z.object({ /* ... */ })
type FormValues = z.infer<typeof schema>

const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
  resolver: zodResolver(schema),
})
```

Los componentes `Input`, `Textarea` y `Select` aceptan `ref` mediante `forwardRef` y son compatibles con el spread `{...register('campo')}`.

Los modales con formularios reciben el estado `isPending` del hook para deshabilitar el submit y mostrar el spinner durante la mutation.

---

## 6. Autorización en el Frontend

La autorización es **informacional**: el backend es la fuente de verdad. El frontend solo usa el rol para:
- Mostrar / ocultar elementos de navegación en `Navbar`.
- Mostrar / ocultar botones de gestión en páginas (crear evento, editar, eliminar, gestionar sesiones).
- Redirigir a `/eventos` si se accede a una ruta sin autenticación (`ProtectedRoute`).

| Rol | Navegación visible |
|-----|--------------------|
| `ADMIN` | Eventos, Ponentes, Usuarios, Perfil |
| `PROMOTOR` | Eventos, Ponentes, Perfil |
| `ASISTENTE` | Eventos, Mis Inscripciones, Perfil |

```typescript
// Patrón de guard en página
const canManage = user?.role === UserRole.ADMIN ||
                  (user?.role === UserRole.PROMOTOR && event.organizer_id === user.id)
```

---

## 7. Routing

```
/                   → redirect /eventos
/login              → LoginPage (pública)
/register           → RegisterPage (pública)
/eventos            → EventsPage (protegida)
/eventos/nuevo      → EventFormPage create (protegida)
/eventos/:id        → EventDetailPage (protegida)
/eventos/:id/editar → EventFormPage edit (protegida)
/mis-inscripciones  → MyRegistrationsPage (protegida)
/ponentes           → SpeakersPage (protegida)
/usuarios           → UsersPage (protegida)
/perfil             → ProfilePage (protegida)
*                   → redirect /eventos
```

> **Orden crítico**: `/eventos/nuevo` se registra antes de `/eventos/:id` para evitar que el literal `"nuevo"` sea interpretado como un UUID de evento.

Todas las páginas protegidas están bajo `<ProtectedRoute>` (verifica `isAuthenticated` en Zustand) y `<AppLayout>` (renderiza Navbar).

Cada página usa `lazy()` + `<Suspense>` → code splitting automático por ruta en Vite.

---

## 8. Internacionalización

Todos los textos visibles están en `src/i18n/locales/es.json`. En el JSX se usa siempre `t('clave')` — ningún string en español aparece hardcodeado en componentes.

```typescript
const { t } = useTranslation()
// ↓
<Button>{t('events.create')}</Button>
```

La configuración (`src/i18n/index.ts`) inicializa i18next solo con el idioma `es`. Para agregar un idioma nuevo: agregar `locales/en.json` y registrarlo en el init.

---

## 9. Contratos TypeScript

`src/types/index.ts` es el **espejo exacto del backend** (sin generación automática desde OpenAPI). La trazabilidad es:

```
UserRole           ← app/models/user.py        UserRole(StrEnum)
EventStatus        ← app/models/event.py       EventStatus(StrEnum)
EventResponse      ← app/schemas/event.py      EventResponse
SessionCreate      ← app/schemas/session.py    SessionCreate
PaginatedResponse  ← app/schemas/common.py     PaginatedResponse[T]
ApiError           ← app/core/middleware.py    (envelope de errores)
```

**Convenciones importantes:**
- Los UUIDs llegan como `string`, no como `UUID` del browser.
- Las fechas son ISO 8601 sin timezone (`"2026-06-15T09:00:00"`). Usar `formatDateTime()` de `lib/utils.ts` para mostrarlas.
- `tags` del evento es un CSV (`"tech,ia"`). Usar `parseTags(event.tags)` para obtener `string[]`.
- El campo `available_capacity` es calculado en el backend; no derivarlo en el frontend.

---

## 10. Variables de Entorno

```dotenv
# frontend/.env (desarrollo local)
VITE_API_BASE_URL=http://localhost:8000

# frontend/.env (Docker — el browser llama al backend directamente via CORS)
VITE_API_BASE_URL=http://localhost:8000

# producción con nginx proxy (elimina CORS, URL relativa)
VITE_API_BASE_URL=
```

La variable se embebe en el bundle en tiempo de build (`import.meta.env.VITE_API_BASE_URL`). Un cambio de URL requiere rebuild.

---

## 11. Desarrollo Local

### Prerrequisitos

- Node.js ≥ 18
- npm ≥ 9
- Backend corriendo en `http://localhost:8000` (ver instrucciones en `../backend/README.md`)

### Comandos

```bash
cd frontend

# Instalar dependencias
npm install

# Servidor de desarrollo (HMR, puerto 5173)
npm run dev

# Type-check + build de producción
npm run build

# Preview del build de producción
npm run preview

# Correr tests unitarios
npm test

# Tests con cobertura
npm run test:coverage

# Storybook (componentes aislados)
npm run storybook
```

### Estructura de archivos de entorno

```
frontend/
├── .env              # VITE_API_BASE_URL=http://localhost:8000 (no commiteado)
├── .env.example      # Plantilla (commiteada)
└── .env.production   # Para builds de producción (no commiteado)
```

---

## 12. Build y Despliegue

```bash
# Build óptimo para producción
npm run build
# → genera dist/ con assets con hash para cache-busting

# El Dockerfile hace multistage:
#   1. node:18-alpine → npm run build
#   2. nginx:alpine   → sirve dist/ en puerto 80
```

El `nginx.conf` incluido sirve la SPA con fallback a `index.html` para que el routing del browser funcione en recargas directas (ej: `/eventos/uuid`).

---

## 13. Tests

```bash
# Vitest en modo watch
npm test

# Cobertura (genera htmlcov/)
npm run test:coverage

# UI interactivo de Vitest
npm run test:ui
```

Los tests de componentes usan `@testing-library/react` + `jsdom`. Los tests de la capa de servicios mockean `fetch` directamente. La cobertura actual incluye el componente `Button` como ejemplo de patrón de test para componentes UI.

---

## 14. Observabilidad

Sentry se inicializa condicionalmente en `src/lib/sentry.ts`:

```typescript
// Solo activo si VITE_SENTRY_DSN está definido
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({ dsn: import.meta.env.VITE_SENTRY_DSN, ... })
}
```

En desarrollo, Sentry está inactivo. Para activarlo en producción, agregar `VITE_SENTRY_DSN=<dsn>` al entorno de build.
