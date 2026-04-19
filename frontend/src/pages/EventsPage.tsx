import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useEvents } from '@/hooks/useEvents'
import { useAuthStore } from '@/store/auth.store'
import { EventCard, EventSearch } from '@/components/events'
import { Button, EmptyState, Spinner } from '@/components/ui'
import { PAGINATION_DEFAULT_LIMIT } from '@/constants'
import { ROUTES } from '@/constants'
import { UserRole } from '@/types'
import type { EventStatus } from '@/types'

export function EventsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<EventStatus | undefined>()
  const [offset, setOffset] = useState(0)

  const { data, isLoading, isError, error } = useEvents({
    q: query || undefined,
    status,
    offset,
    limit: PAGINATION_DEFAULT_LIMIT,
  })

  const handleSearch = useCallback((q: string, s?: EventStatus) => {
    setQuery(q)
    setStatus(s)
    setOffset(0)
  }, [])

  const totalPages = data ? Math.ceil(data.total / PAGINATION_DEFAULT_LIMIT) : 0
  const currentPage = Math.floor(offset / PAGINATION_DEFAULT_LIMIT) + 1
  const hasMore = offset + PAGINATION_DEFAULT_LIMIT < (data?.total ?? 0)

  const canCreateEvent =
    user?.role === UserRole.ADMIN || user?.role === UserRole.PROMOTOR

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{t('events.title')}</h1>
        <div className="flex items-center gap-3">
          {data && (
            <span className="text-sm text-gray-500" aria-live="polite">
              {t('events.total_other', { count: data.total })}
            </span>
          )}
          {canCreateEvent && (
            <Button onClick={() => navigate(ROUTES.EVENT_CREATE)}>
              + {t('events.create')}
            </Button>
          )}
        </div>
      </div>

      <EventSearch onSearch={handleSearch} />

      {isLoading && (
        <div className="flex justify-center py-12" role="status">
          <Spinner size="lg" />
        </div>
      )}

      {isError && (
        <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : t('common.genericError')}
        </p>
      )}

      {!isLoading && !isError && data?.items.length === 0 && (
        <EmptyState
          title={t('events.empty')}
          description={t('events.emptyDescription')}
          action={
            canCreateEvent ? (
              <Button onClick={() => navigate(ROUTES.EVENT_CREATE)} className="mt-2">
                + {t('events.create')}
              </Button>
            ) : undefined
          }
        />
      )}

      {data && data.items.length > 0 && (
        <>
          <ul
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-label={t('events.list')}
          >
            {data.items.map((event) => (
              <li key={event.id}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <nav
              className="flex items-center justify-center gap-3"
              aria-label={t('common.pagination')}
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGINATION_DEFAULT_LIMIT))}
                aria-label={t('common.previousPage')}
              >
                ← {t('common.previous')}
              </Button>
              <span className="text-sm text-gray-600" aria-live="polite">
                {t('common.page', { current: currentPage, total: totalPages })}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasMore}
                onClick={() => setOffset(offset + PAGINATION_DEFAULT_LIMIT)}
                aria-label={t('common.nextPage')}
              >
                {t('common.next')} →
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
