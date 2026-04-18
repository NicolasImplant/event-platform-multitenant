// =============================================================================
// MIS EVENTOS — Contratos TypeScript del Frontend
// Espejo del backend: app/schemas/, app/models/, app/core/exceptions.py
// =============================================================================

// -----------------------------------------------------------------------------
// ENUMS
// -----------------------------------------------------------------------------

export const UserRole = {
  ADMIN: 'admin',
  PROMOTOR: 'promotor',
  ASISTENTE: 'asistente',
} as const
export type UserRole = (typeof UserRole)[keyof typeof UserRole]

export const EventStatus = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  FULL: 'full',
  CANCELLED: 'cancelled',
  FINISHED: 'finished',
} as const
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus]

export const RegistrationStatus = {
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
} as const
export type RegistrationStatus = (typeof RegistrationStatus)[keyof typeof RegistrationStatus]

// -----------------------------------------------------------------------------
// ERROR CODES — app/core/exceptions.py
// -----------------------------------------------------------------------------

export const ErrorCode = {
  AUTH_ERROR: 'AUTH_ERROR',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  CONFLICT: 'CONFLICT',
  BUSINESS_ERROR: 'BUSINESS_ERROR',
  EVENT_FULL: 'EVENT_FULL',
  EVENT_NOT_PUBLISHED: 'EVENT_NOT_PUBLISHED',
  SCHEDULE_CONFLICT: 'SCHEDULE_CONFLICT',
  SESSION_OUT_OF_RANGE: 'SESSION_OUT_OF_RANGE',
  REGISTRATION_NOT_ALLOWED: 'REGISTRATION_NOT_ALLOWED',
  ALREADY_REGISTERED: 'ALREADY_REGISTERED',
  NOT_REGISTERED: 'NOT_REGISTERED',
  CAPACITY_EXCEEDED: 'CAPACITY_EXCEEDED',
  STORAGE_ERROR: 'STORAGE_ERROR',
  FILE_UPLOAD_ERROR: 'FILE_UPLOAD_ERROR',
  FILE_SIZE_EXCEEDED: 'FILE_SIZE_EXCEEDED',
  FILE_TYPE_NOT_ALLOWED: 'FILE_TYPE_NOT_ALLOWED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

// -----------------------------------------------------------------------------
// ERROR ENVELOPE — app/schemas/common.py → ErrorResponse
// -----------------------------------------------------------------------------

export interface ApiError {
  error_code: ErrorCode
  message: string
  details: Record<string, unknown>
  request_id: string | null
}

export class ApiException extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: ApiError,
  ) {
    super(payload.message)
    this.name = 'ApiException'
  }

  get code(): ErrorCode {
    return this.payload.error_code
  }

  is(code: ErrorCode): boolean {
    return this.payload.error_code === code
  }
}

// -----------------------------------------------------------------------------
// PAGINACIÓN — app/schemas/common.py → PaginatedResponse[T]
// -----------------------------------------------------------------------------

export interface PaginatedResponse<T> {
  total: number
  offset: number
  limit: number
  items: T[]
}

export interface MessageResponse {
  message: string
}

// -----------------------------------------------------------------------------
// AUTH — app/schemas/auth.py
// -----------------------------------------------------------------------------

export interface RegisterRequest {
  tenant_slug: string
  tenant_name: string
  full_name: string
  email: string
  password: string
}

export interface LoginRequest {
  tenant_slug: string
  email: string
  password: string
}

export interface RefreshRequest {
  refresh_token: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: 'bearer'
}

export interface CurrentUserResponse {
  id: string
  tenant_id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  is_verified: boolean
}

// -----------------------------------------------------------------------------
// USUARIOS — app/schemas/user.py
// -----------------------------------------------------------------------------

export interface UserResponse {
  id: string
  tenant_id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  is_verified: boolean
}

export interface UserCreate {
  email: string
  password: string
  full_name: string
  role?: UserRole
}

export interface UserUpdate {
  full_name?: string
  email?: string
  role?: UserRole
  is_active?: boolean
}

export interface UserProfileUpdate {
  full_name?: string
  email?: string
}

// -----------------------------------------------------------------------------
// EVENTOS — app/schemas/event.py
// -----------------------------------------------------------------------------

export interface EventResponse {
  id: string
  tenant_id: string
  organizer_id: string
  title: string
  description: string | null
  location: string
  start_date: string
  end_date: string
  max_capacity: number
  current_registrations: number
  available_capacity: number
  status: EventStatus
  image_url: string | null
  tags: string | null
  created_at: string
}

export interface EventCreate {
  title: string
  description?: string
  location: string
  start_date: string
  end_date: string
  max_capacity: number
  tags?: string
}

export interface EventUpdate {
  title?: string
  description?: string
  location?: string
  start_date?: string
  end_date?: string
  max_capacity?: number
  status?: EventStatus
  tags?: string
}

export interface EventSearchParams {
  q?: string
  status?: EventStatus
  offset?: number
  limit?: number
}

export const EVENT_TRANSITIONS: Partial<Record<EventStatus, EventStatus[]>> = {
  [EventStatus.DRAFT]: [EventStatus.PUBLISHED, EventStatus.CANCELLED],
  [EventStatus.PUBLISHED]: [EventStatus.CANCELLED],
}

// -----------------------------------------------------------------------------
// SESIONES — app/schemas/session.py
// -----------------------------------------------------------------------------

export interface SessionResponse {
  id: string
  event_id: string
  speaker_id: string | null
  title: string
  description: string | null
  room: string | null
  start_time: string
  end_time: string
  max_capacity: number | null
  current_registrations: number
  available_capacity: number | null
  created_at: string
}

export interface SessionCreate {
  title: string
  description?: string
  room?: string
  start_time: string
  end_time: string
  max_capacity?: number
  speaker_id?: string
}

export interface SessionUpdate {
  title?: string
  description?: string
  room?: string
  start_time?: string
  end_time?: string
  max_capacity?: number
  speaker_id?: string
}

// -----------------------------------------------------------------------------
// PONENTES — app/schemas/speaker.py
// -----------------------------------------------------------------------------

export interface SpeakerResponse {
  id: string
  tenant_id: string
  name: string
  bio: string | null
  email: string | null
  photo_url: string | null
}

export interface SpeakerCreate {
  name: string
  bio?: string
  email?: string
}

export interface SpeakerUpdate {
  name?: string
  bio?: string
  email?: string
}

// -----------------------------------------------------------------------------
// REGISTROS — app/schemas/registration.py
// -----------------------------------------------------------------------------

export interface EventRegistrationResponse {
  id: string
  user_id: string
  event_id: string
  status: RegistrationStatus
  created_at: string
  cancelled_at: string | null
}

// AttendeeResponse existe en el schema del backend pero el router /attendees
// devuelve EventRegistrationResponse (no AttendeeResponse). Se mantiene el tipo
// por si se añade un endpoint dedicado en el futuro.
export interface AttendeeResponse {
  user_id: string
  full_name: string
  email: string
  status: RegistrationStatus
  registered_at: string
}

// -----------------------------------------------------------------------------
// JWT PAYLOAD — decodificado en frontend (sin verificar firma)
// -----------------------------------------------------------------------------

export interface JwtPayload {
  sub: string
  tenant_id: string
  role: UserRole
  email: string
  exp: number
  type: 'access' | 'refresh'
}

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------

export function isEventOpen(event: EventResponse): boolean {
  return event.status === EventStatus.PUBLISHED && event.available_capacity > 0
}

export function isEventOwner(event: EventResponse, userId: string): boolean {
  return event.organizer_id === userId
}

export function parseTags(tags: string | null): string[] {
  if (!tags) return []
  return tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}
