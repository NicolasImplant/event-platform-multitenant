import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { eventService } from '@/services'
import { EmptyState, Spinner } from '@/components/ui'
import { getEventDetailPath } from '@/constants'
import { formatDate } from '@/lib/utils'

export function MyRegistrationsPage() {
  const { t } = useTranslation()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['my-registrations'],
    queryFn: () => eventService.myRegistrations(),
  })

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">{t('nav.myRegistrations')}</h1>

      {isLoading && (
        <div className="flex justify-center py-12" role="status">
          <Spinner size="lg" />
        </div>
      )}

      {isError && (
        <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-700">
          {t('common.genericError')}
        </p>
      )}

      {!isLoading && !isError && data?.length === 0 && (
        <EmptyState
          title={t('registrations.empty')}
          description={t('registrations.emptyDescription')}
          action={
            <Link
              to="/eventos"
              className="mt-2 inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Ver eventos
            </Link>
          }
        />
      )}

      {data && data.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label={t('registrations.list')}>
          {data.map((reg) => (
            <li
              key={reg.id}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div>
                <Link
                  to={getEventDetailPath(reg.event_id)}
                  className="font-medium text-blue-600 hover:text-blue-700 focus-visible:outline-none focus-visible:underline"
                >
                  Ver evento
                </Link>
                <p className="mt-0.5 text-xs text-gray-500">
                  {t('registrations.registeredAt', {
                    date: formatDate(reg.created_at),
                  })}
                </p>
                {reg.cancelled_at && (
                  <p className="text-xs text-red-500">
                    {t('registrations.cancelledAt', {
                      date: formatDate(reg.cancelled_at),
                    })}
                  </p>
                )}
              </div>
              <span
                className={`text-xs font-semibold ${
                  reg.status === 'confirmed' ? 'text-green-600' : 'text-red-500'
                }`}
              >
                {t(`registrations.status.${reg.status}`)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
