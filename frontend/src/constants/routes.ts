export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  EVENTS: '/eventos',
  EVENT_DETAIL: '/eventos/:id',
  MY_REGISTRATIONS: '/mis-inscripciones',
  PROFILE: '/perfil',
} as const

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]

export const getEventDetailPath = (id: string): string => `/eventos/${id}`
