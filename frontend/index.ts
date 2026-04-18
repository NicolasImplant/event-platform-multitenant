// =============================================================================
// MIS EVENTOS — Contratos TypeScript del Frontend
// Generados directamente desde el backend (app/schemas/, app/models/)
// NO editar manualmente — derivado de la fuente de verdad del backend
// =============================================================================

// -----------------------------------------------------------------------------
// ENUMS — Espejo de app/models/user.py, event.py, registration.py
// -----------------------------------------------------------------------------

/** app/models/user.py → UserRole (StrEnum) */
export const UserRole = {
  ADMIN: "admin",
  PROMOTOR: "promotor",
  ASISTENTE: "asistente",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

/** app/models/event.py → EventStatus (StrEnum) */
export const EventStatus = {
  DRAFT: "draft",
  PUBLISHED: "published",
  FULL: "full",
  CANCELLED: "cancelled",
  FINISHED: "finished",
} as const;
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];

/** app/models/registration.py → RegistrationStatus (StrEnum) */
export const RegistrationStatus = {
  CONFIRMED: "confirmed",
  CANCELLED: "cancelled",
} as const;
export type RegistrationStatus =
  (typeof RegistrationStatus)[keyof typeof RegistrationStatus];

// -----------------------------------------------------------------------------
// ERROR CODES — Espejo de app/core/exceptions.py (error_code en cada clase)
// -----------------------------------------------------------------------------

export const ErrorCode = {
  // Auth (401)
  AUTH_ERROR: "AUTH_ERROR",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  TOKEN_EXPIRED: "TOKEN_EXPIRED",
  TOKEN_INVALID: "TOKEN_INVALID",
  // Permisos (403)
  INSUFFICIENT_PERMISSIONS: "INSUFFICIENT_PERMISSIONS",
  // Recursos (404)
  NOT_FOUND: "NOT_FOUND",
  // Conflictos (409)
  ALREADY_EXISTS: "ALREADY_EXISTS",
  CONFLICT: "CONFLICT",
  // Negocio (422)
  BUSINESS_ERROR: "BUSINESS_ERROR",
  EVENT_FULL: "EVENT_FULL",
  EVENT_NOT_PUBLISHED: "EVENT_NOT_PUBLISHED",
  SCHEDULE_CONFLICT: "SCHEDULE_CONFLICT",
  SESSION_OUT_OF_RANGE: "SESSION_OUT_OF_RANGE",
  REGISTRATION_NOT_ALLOWED: "REGISTRATION_NOT_ALLOWED",
  ALREADY_REGISTERED: "ALREADY_REGISTERED",
  NOT_REGISTERED: "NOT_REGISTERED",
  CAPACITY_EXCEEDED: "CAPACITY_EXCEEDED",
  // Storage (422 / 500)
  STORAGE_ERROR: "STORAGE_ERROR",
  FILE_UPLOAD_ERROR: "FILE_UPLOAD_ERROR",
  FILE_SIZE_EXCEEDED: "FILE_SIZE_EXCEEDED",
  FILE_TYPE_NOT_ALLOWED: "FILE_TYPE_NOT_ALLOWED",
  // Servidor (500)
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

// -----------------------------------------------------------------------------
// ENVELOPE DE ERROR — Espejo de app/schemas/common.py → ErrorResponse
// y app/core/middleware.py → app_exception_handler
// -----------------------------------------------------------------------------

/** Formato estándar de error del backend en TODOS los endpoints */
export interface ApiError {
  error_code: ErrorCode;
  message: string;
  details: Record<string, unknown>;
  request_id: string | null;
}

/** Error tipado que lanza el cliente HTTP */
export class ApiException extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: ApiError
  ) {
    super(payload.message);
    this.name = "ApiException";
  }

  get code(): ErrorCode {
    return this.payload.error_code;
  }

  is(code: ErrorCode): boolean {
    return this.payload.error_code === code;
  }
}

// -----------------------------------------------------------------------------
// PAGINACIÓN — Espejo de app/schemas/common.py → PaginatedResponse[T]
// -----------------------------------------------------------------------------

/** app/schemas/common.py → PaginatedResponse */
export interface PaginatedResponse<T> {
  total: number;
  offset: number;
  limit: number;
  items: T[];
}

/** app/schemas/common.py → MessageResponse */
export interface MessageResponse {
  message: string;
}

// -----------------------------------------------------------------------------
// AUTH — Espejo de app/schemas/auth.py
// -----------------------------------------------------------------------------

/** POST /api/v1/auth/register → RegisterRequest */
export interface RegisterRequest {
  tenant_slug: string;       // solo a-z, 0-9, guiones
  tenant_name: string;
  full_name: string;
  email: string;
  password: string;          // mínimo 8 chars (validado por Pydantic)
}

/** POST /api/v1/auth/login → LoginRequest */
export interface LoginRequest {
  tenant_slug: string;
  email: string;
  password: string;
}

/** POST /api/v1/auth/refresh → RefreshRequest */
export interface RefreshRequest {
  refresh_token: string;
}

/** Response de /register, /login, /refresh → TokenResponse */
export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
}

/** GET /api/v1/auth/me → CurrentUserResponse */
export interface CurrentUserResponse {
  id: string;          // UUID como string
  tenant_id: string;   // UUID como string
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
}

// -----------------------------------------------------------------------------
// USUARIOS — Espejo de app/schemas/user.py
// -----------------------------------------------------------------------------

/** GET /api/v1/users/{id}, GET /api/v1/users/me → UserResponse */
export interface UserResponse {
  id: string;
  tenant_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
}

/** POST /api/v1/users/ → UserCreate (solo Admin) */
export interface UserCreate {
  email: string;
  password: string;         // mínimo 8 chars
  full_name: string;
  role?: UserRole;          // default: asistente
}

/** PUT /api/v1/users/{id} → UserUpdate (solo Admin) */
export interface UserUpdate {
  full_name?: string;
  email?: string;
  role?: UserRole;
  is_active?: boolean;
}

/** PUT /api/v1/users/me → UserProfileUpdate (propio usuario) */
export interface UserProfileUpdate {
  full_name?: string;
  email?: string;
}

// -----------------------------------------------------------------------------
// EVENTOS — Espejo de app/schemas/event.py
// -----------------------------------------------------------------------------

/** GET /api/v1/events/{id}, items en PaginatedResponse → EventResponse */
export interface EventResponse {
  id: string;
  tenant_id: string;
  organizer_id: string;
  title: string;
  description: string | null;
  location: string;
  start_date: string;            // ISO 8601
  end_date: string;              // ISO 8601
  max_capacity: number;
  current_registrations: number;
  available_capacity: number;    // propiedad calculada del modelo
  status: EventStatus;
  image_url: string | null;
  tags: string | null;           // CSV: "tech,innovacion,ia"
  created_at: string;            // ISO 8601
}

/** POST /api/v1/events/ → EventCreate */
export interface EventCreate {
  title: string;
  description?: string;
  location: string;
  start_date: string;            // ISO 8601, end_date > start_date (validado BE)
  end_date: string;
  max_capacity: number;          // > 0 y ≤ EVENT_MAX_CAPACITY_LIMIT (10_000)
  tags?: string;
}

/** PUT /api/v1/events/{id} → EventUpdate (todos los campos opcionales) */
export interface EventUpdate {
  title?: string;
  description?: string;
  location?: string;
  start_date?: string;
  end_date?: string;
  max_capacity?: number;
  status?: EventStatus;
  tags?: string;
}

/** Query params de GET /api/v1/events/ */
export interface EventSearchParams {
  q?: string;              // búsqueda parcial en title, description, tags
  status?: EventStatus;
  offset?: number;         // default 0
  limit?: number;          // default 20, max 100 (PAGINATION_MAX_SIZE)
}

// Estados de transición válidos (documentados en README sección 5.2)
export const EVENT_TRANSITIONS: Partial<Record<EventStatus, EventStatus[]>> = {
  [EventStatus.DRAFT]: [EventStatus.PUBLISHED, EventStatus.CANCELLED],
  [EventStatus.PUBLISHED]: [EventStatus.CANCELLED],   // FULL y FINISHED son automáticos
};

// -----------------------------------------------------------------------------
// SESIONES — Espejo de app/schemas/session.py
// -----------------------------------------------------------------------------

/** GET /api/v1/events/{id}/sessions/{sid} → SessionResponse */
export interface SessionResponse {
  id: string;
  event_id: string;
  speaker_id: string | null;
  title: string;
  description: string | null;
  room: string | null;
  start_time: string;            // ISO 8601, dentro del rango del evento padre
  end_time: string;              // ISO 8601, end_time > start_time (validado BE)
  max_capacity: number | null;   // null = sin límite propio
  current_registrations: number;
  available_capacity: number | null;
  created_at: string;
}

/** POST /api/v1/events/{id}/sessions/ → SessionCreate */
export interface SessionCreate {
  title: string;
  description?: string;
  room?: string;
  start_time: string;            // debe estar dentro del rango del evento padre
  end_time: string;
  max_capacity?: number;         // si se envía, no puede superar el del evento
  speaker_id?: string;           // UUID de Speaker
}

/** PUT /api/v1/events/{id}/sessions/{sid} → SessionUpdate */
export interface SessionUpdate {
  title?: string;
  description?: string;
  room?: string;
  start_time?: string;
  end_time?: string;
  max_capacity?: number;
  speaker_id?: string;
}

// -----------------------------------------------------------------------------
// PONENTES — Espejo de app/schemas/speaker.py
// -----------------------------------------------------------------------------

/** GET /api/v1/speakers/ → SpeakerResponse */
export interface SpeakerResponse {
  id: string;
  tenant_id: string;
  name: string;
  bio: string | null;
  email: string | null;
  photo_url: string | null;
}

/** POST /api/v1/speakers/ → SpeakerCreate */
export interface SpeakerCreate {
  name: string;
  bio?: string;
  email?: string;
}

/** PUT /api/v1/speakers/{id} → SpeakerUpdate */
export interface SpeakerUpdate {
  name?: string;
  bio?: string;
  email?: string;
}

// -----------------------------------------------------------------------------
// REGISTROS — Espejo de app/schemas/registration.py
// -----------------------------------------------------------------------------

/** POST /api/v1/events/{id}/register, GET my-registrations → EventRegistrationResponse */
export interface EventRegistrationResponse {
  id: string;
  user_id: string;
  event_id: string;
  status: RegistrationStatus;
  created_at: string;
  cancelled_at: string | null;
}

/** GET /api/v1/events/{id}/attendees → AttendeeResponse */
export interface AttendeeResponse {
  user_id: string;
  full_name: string;
  email: string;
  status: RegistrationStatus;
  registered_at: string;
}

// -----------------------------------------------------------------------------
// PAYLOAD DEL JWT — Decodificado en el frontend (sin verificar firma)
// Espejo de AuthService._build_tokens() en app/services/auth.py
// -----------------------------------------------------------------------------

export interface JwtPayload {
  sub: string;          // user_id (UUID)
  tenant_id: string;    // UUID
  role: UserRole;
  email: string;
  exp: number;          // Unix timestamp
  type: "access" | "refresh";
}

// -----------------------------------------------------------------------------
// HELPERS — Utilidades de tipado
// -----------------------------------------------------------------------------

/** Detecta si un evento puede recibir nuevos registros */
export function isEventOpen(event: EventResponse): boolean {
  return (
    event.status === EventStatus.PUBLISHED &&
    event.available_capacity > 0
  );
}

/** Detecta si el usuario autenticado es dueño de un evento */
export function isEventOwner(event: EventResponse, userId: string): boolean {
  return event.organizer_id === userId;
}

/** Formatea los tags CSV del backend en un array limpio */
export function parseTags(tags: string | null): string[] {
  if (!tags) return [];
  return tags.split(",").map((t) => t.trim()).filter(Boolean);
}
