// =============================================================================
// MIS EVENTOS — Capa de servicios API
// Un objeto de servicio por router del backend (app/routers/)
// =============================================================================

import { api } from './http'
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
  SessionResponse,
  SessionCreate,
  SessionUpdate,
  SpeakerResponse,
  SpeakerCreate,
  SpeakerUpdate,
} from '@/types'

// -----------------------------------------------------------------------------
// AUTH — app/routers/auth.py
// -----------------------------------------------------------------------------

export const authService = {
  register: (data: RegisterRequest) => api.post<TokenResponse>('/auth/register', data),
  login: (data: LoginRequest) => api.post<TokenResponse>('/auth/login', data),
  refresh: (data: RefreshRequest) => api.post<TokenResponse>('/auth/refresh', data),
  me: () => api.get<CurrentUserResponse>('/auth/me'),
}

// -----------------------------------------------------------------------------
// USUARIOS — app/routers/users.py
// -----------------------------------------------------------------------------

export const userService = {
  list: (offset = 0, limit = 20) =>
    api.get<PaginatedResponse<UserResponse>>(`/users/?offset=${offset}&limit=${limit}`),

  create: (data: UserCreate) => api.post<UserResponse>('/users/', data),

  me: () => api.get<UserResponse>('/users/me'),

  updateMe: (data: UserProfileUpdate) => api.put<UserResponse>('/users/me', data),

  getById: (id: string) => api.get<UserResponse>(`/users/${id}`),

  update: (id: string, data: UserUpdate) => api.put<UserResponse>(`/users/${id}`, data),

  deactivate: (id: string) => api.delete(`/users/${id}`),
}

// -----------------------------------------------------------------------------
// EVENTOS — app/routers/events.py
// -----------------------------------------------------------------------------

export const eventService = {
  list: (params: EventSearchParams = {}) => {
    const qs = new URLSearchParams()
    if (params.q) qs.set('q', params.q)
    if (params.status) qs.set('status', params.status)
    if (params.offset !== undefined) qs.set('offset', String(params.offset))
    if (params.limit !== undefined) qs.set('limit', String(params.limit))
    return api.get<PaginatedResponse<EventResponse>>(`/events/?${qs.toString()}`)
  },

  create: (data: EventCreate) => api.post<EventResponse>('/events/', data),

  // IMPORTANTE: este endpoint debe registrarse ANTES de /{id} en Vue/React Router
  myRegistrations: (offset = 0, limit = 20) =>
    api.get<EventRegistrationResponse[]>(
      `/events/my-registrations?offset=${offset}&limit=${limit}`,
    ),

  getById: (id: string) => api.get<EventResponse>(`/events/${id}`),

  update: (id: string, data: EventUpdate) => api.put<EventResponse>(`/events/${id}`, data),

  delete: (id: string) => api.delete(`/events/${id}`),

  uploadImage: (id: string, file: File) =>
    api.upload<EventResponse>(`/events/${id}/image`, file),

  register: (id: string) =>
    api.post<EventRegistrationResponse>(`/events/${id}/register`),

  cancelRegistration: (id: string) => api.delete(`/events/${id}/register`),

  // Bug fix: el backend devuelve EventRegistrationResponse[], no AttendeeResponse[]
  attendees: (id: string, offset = 0, limit = 50) =>
    api.get<EventRegistrationResponse[]>(
      `/events/${id}/attendees?offset=${offset}&limit=${limit}`,
    ),
}

// -----------------------------------------------------------------------------
// SESIONES — app/routers/sessions.py
// -----------------------------------------------------------------------------

export const sessionService = {
  list: (eventId: string) => api.get<SessionResponse[]>(`/events/${eventId}/sessions/`),

  create: (eventId: string, data: SessionCreate) =>
    api.post<SessionResponse>(`/events/${eventId}/sessions/`, data),

  getById: (eventId: string, sessionId: string) =>
    api.get<SessionResponse>(`/events/${eventId}/sessions/${sessionId}`),

  update: (eventId: string, sessionId: string, data: SessionUpdate) =>
    api.put<SessionResponse>(`/events/${eventId}/sessions/${sessionId}`, data),

  delete: (eventId: string, sessionId: string) =>
    api.delete(`/events/${eventId}/sessions/${sessionId}`),
}

// -----------------------------------------------------------------------------
// PONENTES — app/routers/speakers.py
// -----------------------------------------------------------------------------

export const speakerService = {
  list: () => api.get<SpeakerResponse[]>('/speakers/'),

  create: (data: SpeakerCreate) => api.post<SpeakerResponse>('/speakers/', data),

  update: (id: string, data: SpeakerUpdate) =>
    api.put<SpeakerResponse>(`/speakers/${id}`, data),

  uploadPhoto: (id: string, file: File) =>
    api.upload<SpeakerResponse>(`/speakers/${id}/photo`, file),
}
