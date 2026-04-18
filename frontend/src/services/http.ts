// =============================================================================
// MIS EVENTOS — Cliente HTTP
// Interceptores: Bearer JWT, X-Tenant-ID, refresh automático, ApiException
// =============================================================================

import { API_BASE_URL, API_PREFIX } from '@/constants/api'
import { STORAGE_KEYS } from '@/constants/storage'
import { ApiException } from '@/types'
import type { ApiError, ErrorCode } from '@/types'

// -----------------------------------------------------------------------------
// Manejo de tokens
// -----------------------------------------------------------------------------

export const tokenStorage = {
  getAccess: (): string | null => localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
  getRefresh: (): string | null => localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
  getTenant: (): string | null => localStorage.getItem(STORAGE_KEYS.TENANT_SLUG),
  set: (access: string, refresh: string, tenant: string): void => {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, access)
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refresh)
    localStorage.setItem(STORAGE_KEYS.TENANT_SLUG, tenant)
  },
  clear: (): void => {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)
    localStorage.removeItem(STORAGE_KEYS.TENANT_SLUG)
  },
}

// -----------------------------------------------------------------------------
// Decodificación liviana del JWT (sin verificar firma)
// -----------------------------------------------------------------------------

export function decodeJwtPayload<T = Record<string, unknown>>(token: string): T {
  const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(atob(base64)) as T
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = decodeJwtPayload<{ exp: number }>(token)
    return Date.now() / 1000 > payload.exp - 30
  } catch {
    return true
  }
}

// -----------------------------------------------------------------------------
// Refresh silencioso del access token (singleton promise)
// -----------------------------------------------------------------------------

let refreshPromise: Promise<string> | null = null

async function silentRefresh(): Promise<string> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const refreshToken = tokenStorage.getRefresh()
    if (!refreshToken) throw new Error('No refresh token')

    const res = await fetch(`${API_BASE_URL}${API_PREFIX}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })

    if (!res.ok) {
      tokenStorage.clear()
      window.dispatchEvent(new CustomEvent('auth:expired'))
      throw new Error('Refresh failed')
    }

    const data = (await res.json()) as { access_token: string; refresh_token: string }
    const tenant = tokenStorage.getTenant() ?? ''
    tokenStorage.set(data.access_token, data.refresh_token, tenant)
    return data.access_token
  })().finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}

// -----------------------------------------------------------------------------
// Función base de fetch tipado
// -----------------------------------------------------------------------------

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth = false, ...fetchOptions } = options

  const headers = new Headers(fetchOptions.headers ?? {})

  if (!headers.has('Content-Type') && !(fetchOptions.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  if (!skipAuth) {
    let token = tokenStorage.getAccess()

    if (token && isTokenExpired(token)) {
      token = await silentRefresh()
    }

    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    const tenant = tokenStorage.getTenant()
    if (tenant) {
      headers.set('X-Tenant-ID', tenant)
    }
  }

  const res = await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
    ...fetchOptions,
    headers,
  })

  if (res.status === 204) return undefined as unknown as T

  const json = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new ApiException(res.status, json as ApiError)
  }

  return json as T
}

// -----------------------------------------------------------------------------
// Métodos de conveniencia tipados
// -----------------------------------------------------------------------------

export const api = {
  get: <T>(path: string, init?: RequestInit) => apiFetch<T>(path, { ...init, method: 'GET' }),

  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    apiFetch<T>(path, {
      ...init,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown, init?: RequestInit) =>
    apiFetch<T>(path, {
      ...init,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T = void>(path: string, init?: RequestInit) =>
    apiFetch<T>(path, { ...init, method: 'DELETE' }),

  upload: <T>(path: string, file: File, fieldName = 'file') => {
    const form = new FormData()
    form.append(fieldName, file)
    return apiFetch<T>(path, { method: 'POST', body: form })
  },
}

// -----------------------------------------------------------------------------
// Mapa de error_code → mensaje legible (fallback; la UI usa i18n)
// -----------------------------------------------------------------------------

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  AUTH_ERROR: 'Error de autenticación',
  INVALID_CREDENTIALS: 'Email o contraseña incorrectos',
  TOKEN_EXPIRED: 'Tu sesión expiró. Inicia sesión nuevamente',
  TOKEN_INVALID: 'Token inválido. Inicia sesión nuevamente',
  INSUFFICIENT_PERMISSIONS: 'No tienes permisos para realizar esta acción',
  NOT_FOUND: 'El recurso solicitado no existe',
  ALREADY_EXISTS: 'Ya existe un registro con esos datos',
  CONFLICT: 'Conflicto con el estado actual del recurso',
  BUSINESS_ERROR: 'Error en la lógica del sistema',
  EVENT_FULL: 'Este evento ya no tiene cupos disponibles',
  EVENT_NOT_PUBLISHED: 'Este evento no está disponible para inscripción',
  SCHEDULE_CONFLICT: 'El horario de la sesión se solapa con otra existente',
  SESSION_OUT_OF_RANGE: 'La sesión debe estar dentro del rango de fechas del evento',
  REGISTRATION_NOT_ALLOWED: 'No es posible inscribirse a este evento',
  ALREADY_REGISTERED: 'Ya estás inscrito en este evento',
  NOT_REGISTERED: 'No estás inscrito en este evento',
  CAPACITY_EXCEEDED: 'La capacidad solicitada supera el límite permitido',
  STORAGE_ERROR: 'Error en el servicio de almacenamiento',
  FILE_UPLOAD_ERROR: 'Error al subir el archivo',
  FILE_SIZE_EXCEEDED: 'El archivo supera el tamaño máximo de 5 MB',
  FILE_TYPE_NOT_ALLOWED: 'Tipo de archivo no permitido. Usa JPG, PNG o WebP',
  INTERNAL_ERROR: 'Error interno del servidor. Intenta de nuevo',
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiException) {
    return ERROR_MESSAGES[error.code] ?? error.payload.message
  }
  if (error instanceof Error) return error.message
  return 'Error inesperado'
}
