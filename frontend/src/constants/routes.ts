export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  EVENTS: '/eventos',
  EVENT_DETAIL: '/eventos/:id',
  EVENT_CREATE: '/eventos/nuevo',
  EVENT_EDIT: '/eventos/:id/editar',
  MY_REGISTRATIONS: '/mis-inscripciones',
  SPEAKERS: '/ponentes',
  USERS: '/usuarios',
  PROFILE: '/perfil',
} as const

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]

export const getEventDetailPath = (id: string): string => `/eventos/${id}`
export const getEventEditPath = (id: string): string => `/eventos/${id}/editar`
