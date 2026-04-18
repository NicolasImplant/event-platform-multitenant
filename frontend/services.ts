// =============================================================================
// MIS EVENTOS — Capa de servicios API
// Un servicio por router del backend. Fuente de verdad: app/routers/
// Cada método mapea exactamente a un endpoint con su método HTTP y path.
// =============================================================================

import { api } from "./http";
import type {
  TokenResponse,
  RegisterRequest,
  LoginRequest,
  RefreshRequest,
  CurrentUserResponse,
  UserResponse,
  UserCreate,
  UserUpdate,
  UserProfileUpdate,
  PaginatedResponse,
  EventResponse,
  EventCreate,
  EventUpdate,
  EventSearchParams,
  EventRegistrationResponse,
  AttendeeResponse,
  SessionResponse,
  SessionCreate,
  SessionUpdate,
  SpeakerResponse,
  SpeakerCreate,
  SpeakerUpdate,
} from "./index";

// -----------------------------------------------------------------------------
// AUTH — Espejo de app/routers/auth.py
// -----------------------------------------------------------------------------

export const authService = {
  /**
   * POST /api/v1/auth/register
   * Crea un nuevo tenant con su usuario ADMIN inicial.
   * No requiere autenticación.
   */
  register: (data: RegisterRequest) =>
    api.post<TokenResponse>("/auth/register", data),

  /**
   * POST /api/v1/auth/login
   * Retorna access_token + refresh_token.
   * No requiere autenticación.
   */
  login: (data: LoginRequest) =>
    api.post<TokenResponse>("/auth/login", data),

  /**
   * POST /api/v1/auth/refresh
   * Renueva el access token usando el refresh token.
   */
  refresh: (data: RefreshRequest) =>
    api.post<TokenResponse>("/auth/refresh", data),

  /**
   * GET /api/v1/auth/me
   * Requiere Bearer token. Retorna el usuario autenticado.
   */
  me: () =>
    api.get<CurrentUserResponse>("/auth/me"),
};

// -----------------------------------------------------------------------------
// USUARIOS — Espejo de app/routers/users.py
// -----------------------------------------------------------------------------

export const userService = {
  /**
   * GET /api/v1/users/
   * Lista usuarios del tenant. Solo ADMIN.
   */
  list: (offset = 0, limit = 20) =>
    api.get<PaginatedResponse<UserResponse>>(`/users/?offset=${offset}&limit=${limit}`),

  /**
   * POST /api/v1/users/
   * Crea usuario en el tenant. Solo ADMIN.
   */
  create: (data: UserCreate) =>
    api.post<UserResponse>("/users/", data),

  /**
   * GET /api/v1/users/me
   * Perfil del usuario autenticado (cualquier rol).
   */
  me: () =>
    api.get<UserResponse>("/users/me"),

  /**
   * PUT /api/v1/users/me
   * Actualiza nombre y email propios.
   */
  updateMe: (data: UserProfileUpdate) =>
    api.put<UserResponse>("/users/me", data),

  /**
   * GET /api/v1/users/{id}
   * Detalle de un usuario. Solo ADMIN.
   */
  getById: (id: string) =>
    api.get<UserResponse>(`/users/${id}`),

  /**
   * PUT /api/v1/users/{id}
   * Actualiza rol, estado, etc. Solo ADMIN.
   */
  update: (id: string, data: UserUpdate) =>
    api.put<UserResponse>(`/users/${id}`, data),

  /**
   * DELETE /api/v1/users/{id}
   * Desactiva (soft delete). Solo ADMIN. Retorna 204.
   */
  deactivate: (id: string) =>
    api.delete(`/users/${id}`),
};

// -----------------------------------------------------------------------------
// EVENTOS — Espejo de app/routers/events.py
// -----------------------------------------------------------------------------

export const eventService = {
  /**
   * GET /api/v1/events/
   * Lista con paginación y búsqueda. Todos los roles autenticados.
   * q: búsqueda parcial en title, description y tags (ilike en el backend).
   * CORS_ORIGINS incluye localhost:5173 (Vite dev server).
   */
  list: (params: EventSearchParams = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.status) qs.set("status", params.status);
    if (params.offset !== undefined) qs.set("offset", String(params.offset));
    if (params.limit !== undefined) qs.set("limit", String(params.limit));
    return api.get<PaginatedResponse<EventResponse>>(`/events/?${qs.toString()}`);
  },

  /**
   * POST /api/v1/events/
   * Crea evento. ADMIN o PROMOTOR.
   * Validaciones en backend: max_capacity > 0, end_date > start_date.
   */
  create: (data: EventCreate) =>
    api.post<EventResponse>("/events/", data),

  /**
   * GET /api/v1/events/my-registrations
   * Inscripciones del usuario autenticado. Rol ASISTENTE.
   * IMPORTANTE: debe ir ANTES de /events/{id} para no colisionar con Vue Router.
   */
  myRegistrations: (offset = 0, limit = 20) =>
    api.get<EventRegistrationResponse[]>(
      `/events/my-registrations?offset=${offset}&limit=${limit}`
    ),

  /**
   * GET /api/v1/events/{id}
   * Detalle de un evento. Todos los roles autenticados.
   */
  getById: (id: string) =>
    api.get<EventResponse>(`/events/${id}`),

  /**
   * PUT /api/v1/events/{id}
   * Actualiza evento. ADMIN o PROMOTOR dueño (organizer_id === user.id).
   */
  update: (id: string, data: EventUpdate) =>
    api.put<EventResponse>(`/events/${id}`, data),

  /**
   * DELETE /api/v1/events/{id}
   * Soft delete (cambia status a CANCELLED). ADMIN o PROMOTOR dueño.
   * Retorna 204 No Content.
   */
  delete: (id: string) =>
    api.delete(`/events/${id}`),

  /**
   * POST /api/v1/events/{id}/image
   * Sube imagen multipart a MinIO/S3.
   * Restricciones del backend: max 5 MB, extensiones jpg/jpeg/png/webp.
   */
  uploadImage: (id: string, file: File) =>
    api.upload<EventResponse>(`/events/${id}/image`, file),

  /**
   * POST /api/v1/events/{id}/register
   * Inscribe al asistente. Solo rol ASISTENTE.
   * Errores posibles: EVENT_FULL, EVENT_NOT_PUBLISHED, ALREADY_REGISTERED.
   */
  register: (id: string) =>
    api.post<EventRegistrationResponse>(`/events/${id}/register`),

  /**
   * DELETE /api/v1/events/{id}/register
   * Cancela inscripción. Solo rol ASISTENTE.
   * Retorna 204 No Content.
   */
  cancelRegistration: (id: string) =>
    api.delete(`/events/${id}/register`),

  /**
   * GET /api/v1/events/{id}/attendees
   * Lista asistentes confirmados. ADMIN o PROMOTOR.
   */
  attendees: (id: string, offset = 0, limit = 50) =>
    api.get<AttendeeResponse[]>(
      `/events/${id}/attendees?offset=${offset}&limit=${limit}`
    ),
};

// -----------------------------------------------------------------------------
// SESIONES — Espejo de app/routers/sessions.py
// Rutas anidadas bajo /events/{event_id}/sessions/
// -----------------------------------------------------------------------------

export const sessionService = {
  /**
   * GET /api/v1/events/{eventId}/sessions/
   * Lista sesiones ordenadas por start_time. Todos los roles.
   */
  list: (eventId: string) =>
    api.get<SessionResponse[]>(`/events/${eventId}/sessions/`),

  /**
   * POST /api/v1/events/{eventId}/sessions/
   * Crea sesión. ADMIN o PROMOTOR dueño del evento.
   * Validaciones: dentro del rango del evento, sin solapamiento por sala.
   */
  create: (eventId: string, data: SessionCreate) =>
    api.post<SessionResponse>(`/events/${eventId}/sessions/`, data),

  /**
   * GET /api/v1/events/{eventId}/sessions/{sessionId}
   */
  getById: (eventId: string, sessionId: string) =>
    api.get<SessionResponse>(`/events/${eventId}/sessions/${sessionId}`),

  /**
   * PUT /api/v1/events/{eventId}/sessions/{sessionId}
   */
  update: (eventId: string, sessionId: string, data: SessionUpdate) =>
    api.put<SessionResponse>(`/events/${eventId}/sessions/${sessionId}`, data),

  /**
   * DELETE /api/v1/events/{eventId}/sessions/{sessionId}
   * Retorna 204 No Content.
   */
  delete: (eventId: string, sessionId: string) =>
    api.delete(`/events/${eventId}/sessions/${sessionId}`),
};

// -----------------------------------------------------------------------------
// PONENTES — Espejo de app/routers/speakers.py
// -----------------------------------------------------------------------------

export const speakerService = {
  /**
   * GET /api/v1/speakers/
   * Lista ponentes del tenant. ADMIN o PROMOTOR.
   */
  list: () =>
    api.get<SpeakerResponse[]>("/speakers/"),

  /**
   * POST /api/v1/speakers/
   * Crea ponente. ADMIN o PROMOTOR.
   */
  create: (data: SpeakerCreate) =>
    api.post<SpeakerResponse>("/speakers/", data),

  /**
   * PUT /api/v1/speakers/{id}
   */
  update: (id: string, data: SpeakerUpdate) =>
    api.put<SpeakerResponse>(`/speakers/${id}`, data),

  /**
   * POST /api/v1/speakers/{id}/photo
   * Sube foto de perfil. Mismas restricciones que imagen de evento.
   */
  uploadPhoto: (id: string, file: File) =>
    api.upload<SpeakerResponse>(`/speakers/${id}/photo`, file),
};
