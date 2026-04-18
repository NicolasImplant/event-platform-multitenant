import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useEvent } from '@/hooks/useEvent'
import { useRegistration } from '@/hooks/useRegistration'
import { useAuthStore } from '@/store/auth.store'
import { EventStatusBadge } from '@/components/events'
import { Button, Spinner } from '@/components/ui'
import { sessionService } from '@/services'
import { formatDate, formatDateTime, parseTags } from '@/lib/utils'
import { EventStatus, UserRole } from '@/types'
import { ROUTES } from '@/constants'

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)

  const { data: event, isLoading, isError } = useEvent(id!)

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions', id],
    queryFn: () => sessionService.list(id!),
    enabled: !!id,
  })

  const { register, cancel, isRegistering, isCancelling } = useRegistration(id!)

  if (isLoading) {
    return (
      <div className="flex justify-center py-20" role="status">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !event) {
    return (
      <div className="rounded-md bg-red-50 p-6 text-center">
        <p className="text-red-700">{t('events.notFound')}</p>
        <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.EVENTS)} className="mt-4">
          ← {t('common.back')}
        </Button>
      </div>
    )
  }

  const isAsistente = user?.role === UserRole.ASISTENTE
  const canRegister =
    event.status === EventStatus.PUBLISHED && event.available_capacity > 0
  const tags = parseTags(event.tags)

  return (
    <div className="mx-auto max-w-3xl">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-4">
        ← {t('common.back')}
      </Button>

      <div className="rounded-xl bg-white p-8 shadow-sm">
        {event.image_url && (
          <img
            src={event.image_url}
            alt={event.title}
            className="mb-6 h-56 w-full rounded-lg object-cover"
          />
        )}

        <div className="mb-4 flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
          <EventStatusBadge status={event.status} />
        </div>

        {event.description && (
          <p className="mb-6 leading-relaxed text-gray-600">{event.description}</p>
        )}

        <dl className="mb-6 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.location')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{event.location}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.startDate')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDateTime(event.start_date)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.endDate')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDateTime(event.end_date)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.capacity')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">
              {event.current_registrations} / {event.max_capacity}
              <span className="ml-2 text-gray-500">
                ({event.available_capacity} {t('events.available')})
              </span>
            </dd>
          </div>
        </dl>

        {tags.length > 0 && (
          <ul className="mb-6 flex flex-wrap gap-1.5" aria-label={t('events.tags')}>
            {tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700"
              >
                {tag}
              </li>
            ))}
          </ul>
        )}

        {/* Acciones para ASISTENTE */}
        {isAsistente && (
          <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
            {canRegister && (
              <Button onClick={() => register()} loading={isRegistering}>
                {t('events.register')}
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => cancel()}
              loading={isCancelling}
            >
              {t('events.cancelRegistration')}
            </Button>
          </div>
        )}
      </div>

      {/* Sesiones del evento */}
      {sessions.length > 0 && (
        <section className="mt-6 rounded-xl bg-white p-8 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">{t('sessions.title')}</h2>
          <ul className="flex flex-col gap-3">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="rounded-lg border border-gray-100 bg-gray-50 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-medium text-gray-900">{session.title}</h3>
                  {session.room && (
                    <span className="text-xs text-gray-500">
                      {t('sessions.room')}: {session.room}
                    </span>
                  )}
                </div>
                {session.description && (
                  <p className="mt-1 text-sm text-gray-600">{session.description}</p>
                )}
                <p className="mt-2 text-xs text-gray-500">
                  {formatDateTime(session.start_time)} → {formatDateTime(session.end_time)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
