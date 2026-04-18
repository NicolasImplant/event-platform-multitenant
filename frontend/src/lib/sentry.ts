import * as Sentry from '@sentry/react'

export function initSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 0,
    replaysOnErrorSampleRate: 1.0,
  })
}

export function captureException(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (!import.meta.env.VITE_SENTRY_DSN) {
    console.error('[Error]', error, context)
    return
  }
  Sentry.captureException(error, context ? { extra: context } : undefined)
}
