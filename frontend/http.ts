// =============================================================================
// MIS EVENTOS — Cliente HTTP
// Interceptores: Bearer JWT, X-Tenant-ID, refresh automático, ApiException
// Fuente de verdad: app/core/middleware.py, app/core/security.py
// =============================================================================

import { ApiError, ApiException, ErrorCode } from "./index";

// -----------------------------------------------------------------------------
// Configuración base
// -----------------------------------------------------------------------------

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";
const API_PREFIX = "/api/v1";

// Claves de localStorage — mismas que usará authStore de Pinia
const TOKEN_KEY = "mis_eventos_access_token";
const REFRESH_KEY = "mis_eventos_refresh_token";
const TENANT_KEY = "mis_eventos_tenant_slug";

// -----------------------------------------------------------------------------
// Manejo de tokens (llamados desde authStore también)
// -----------------------------------------------------------------------------

export const tokenStorage = {
  getAccess: (): string | null => localStorage.getItem(TOKEN_KEY),
  getRefresh: (): string | null => localStorage.getItem(REFRESH_KEY),
  getTenant: (): string | null => localStorage.getItem(TENANT_KEY),
  set: (access: string, refresh: string, tenant: string) => {
    localStorage.setItem(TOKEN_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
    localStorage.setItem(TENANT_KEY, tenant);
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(TENANT_KEY);
  },
};

// -----------------------------------------------------------------------------
// Decodificación liviana del JWT (sin verificar firma — solo lectura de payload)
// Espejo de app/core/security.py → decode_token()
// -----------------------------------------------------------------------------

export function decodeJwtPayload<T = Record<string, unknown>>(token: string): T {
  const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(base64)) as T;
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = decodeJwtPayload<{ exp: number }>(token);
    // Buffer de 30 segundos para evitar race conditions
    return Date.now() / 1000 > payload.exp - 30;
  } catch {
    return true;
  }
}

// -----------------------------------------------------------------------------
// Refresh silencioso del access token
// Espejo de POST /api/v1/auth/refresh
// -----------------------------------------------------------------------------

let refreshPromise: Promise<string> | null = null;

async function silentRefresh(): Promise<string> {
  // Evitar múltiples refresh simultáneos (singleton promise)
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = tokenStorage.getRefresh();
    if (!refreshToken) throw new Error("No refresh token");

    const res = await fetch(`${BASE_URL}${API_PREFIX}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!res.ok) {
      tokenStorage.clear();
      window.dispatchEvent(new CustomEvent("auth:expired"));
      throw new Error("Refresh failed");
    }

    const data = await res.json();
    const tenant = tokenStorage.getTenant() ?? "";
    tokenStorage.set(data.access_token, data.refresh_token, tenant);
    return data.access_token as string;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

// -----------------------------------------------------------------------------
// Función base de fetch tipado
// Aplica: Bearer token, X-Tenant-ID, refresco automático, ApiException
// -----------------------------------------------------------------------------

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, ...fetchOptions } = options;

  const headers = new Headers(fetchOptions.headers ?? {});

  if (!headers.has("Content-Type") && !(fetchOptions.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth) {
    let token = tokenStorage.getAccess();

    // Refresco proactivo si el token está por expirar
    if (token && isTokenExpired(token)) {
      token = await silentRefresh();
    }

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    // X-Tenant-ID requerido por TenantMiddleware del backend
    // (app/core/middleware.py → TenantMiddleware)
    const tenant = tokenStorage.getTenant();
    if (tenant) {
      headers.set("X-Tenant-ID", tenant);
    }
  }

  const res = await fetch(`${BASE_URL}${API_PREFIX}${path}`, {
    ...fetchOptions,
    headers,
  });

  // 204 No Content — endpoints: DELETE /events/{id}/register, DELETE /events/{id}
  if (res.status === 204) return undefined as unknown as T;

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiException(res.status, json as ApiError);
  }

  return json as T;
}

// -----------------------------------------------------------------------------
// Métodos de conveniencia tipados
// -----------------------------------------------------------------------------

export const api = {
  get: <T>(path: string, init?: RequestInit) =>
    apiFetch<T>(path, { ...init, method: "GET" }),

  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    apiFetch<T>(path, {
      ...init,
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown, init?: RequestInit) =>
    apiFetch<T>(path, {
      ...init,
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T = void>(path: string, init?: RequestInit) =>
    apiFetch<T>(path, { ...init, method: "DELETE" }),

  /** Subida de archivos (imagen de evento, foto de ponente) */
  upload: <T>(path: string, file: File, fieldName = "file") => {
    const form = new FormData();
    form.append(fieldName, file);
    return apiFetch<T>(path, { method: "POST", body: form });
  },
};

// -----------------------------------------------------------------------------
// Mapa de error_code → mensaje amigable en español
// Fuente de verdad: app/core/exceptions.py
// -----------------------------------------------------------------------------

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  AUTH_ERROR: "Error de autenticación",
  INVALID_CREDENTIALS: "Email o contraseña incorrectos",
  TOKEN_EXPIRED: "Tu sesión expiró. Inicia sesión nuevamente",
  TOKEN_INVALID: "Token inválido. Inicia sesión nuevamente",
  INSUFFICIENT_PERMISSIONS: "No tienes permisos para realizar esta acción",
  NOT_FOUND: "El recurso solicitado no existe",
  ALREADY_EXISTS: "Ya existe un registro con esos datos",
  CONFLICT: "Conflicto con el estado actual del recurso",
  BUSINESS_ERROR: "Error en la lógica del sistema",
  EVENT_FULL: "Este evento ya no tiene cupos disponibles",
  EVENT_NOT_PUBLISHED: "Este evento no está disponible para inscripción",
  SCHEDULE_CONFLICT: "El horario de la sesión se solapa con otra existente",
  SESSION_OUT_OF_RANGE: "La sesión debe estar dentro del rango de fechas del evento",
  REGISTRATION_NOT_ALLOWED: "No es posible inscribirse a este evento",
  ALREADY_REGISTERED: "Ya estás inscrito en este evento",
  NOT_REGISTERED: "No estás inscrito en este evento",
  CAPACITY_EXCEEDED: "La capacidad solicitada supera el límite permitido",
  STORAGE_ERROR: "Error en el servicio de almacenamiento",
  FILE_UPLOAD_ERROR: "Error al subir el archivo",
  FILE_SIZE_EXCEEDED: "El archivo supera el tamaño máximo de 5 MB",
  FILE_TYPE_NOT_ALLOWED: "Tipo de archivo no permitido. Usa JPG, PNG o WebP",
  INTERNAL_ERROR: "Error interno del servidor. Intenta de nuevo",
};

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiException) {
    return ERROR_MESSAGES[error.code] ?? error.payload.message;
  }
  if (error instanceof Error) return error.message;
  return "Error inesperado";
}
