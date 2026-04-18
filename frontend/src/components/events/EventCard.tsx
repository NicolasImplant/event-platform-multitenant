import { memo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { EventStatusBadge } from './EventStatusBadge'
import { getEventDetailPath } from '@/constants'
import { formatDate, parseTags } from '@/lib/utils'
import type { EventResponse } from '@/types'

interface EventCardProps {
  event: EventResponse
}

export const EventCard = memo(function EventCard({ event }: EventCardProps) {
  const { t } = useTranslation()
  const tags = parseTags(event.tags)

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base font-semibold leading-tight text-gray-900">
          <Link
            to={getEventDetailPath(event.id)}
            className="hover:text-blue-600 focus-visible:underline focus-visible:outline-none"
          >
            {event.title}
          </Link>
        </h2>
        <EventStatusBadge status={event.status} />
      </div>

      {event.description && (
        <p className="line-clamp-2 text-sm text-gray-600">{event.description}</p>
      )}

      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
        <div>
          <dt className="sr-only">{t('events.location')}</dt>
          <dd>📍 {event.location}</dd>
        </div>
        <div>
          <dt className="sr-only">{t('events.startDate')}</dt>
          <dd>📅 {formatDate(event.start_date)}</dd>
        </div>
        <div>
          <dt className="sr-only">{t('events.capacity')}</dt>
          <dd>
            👥 {event.current_registrations}/{event.max_capacity}
          </dd>
        </div>
      </dl>

      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={t('events.tags')}>
          {tags.map((tag) => (
            <li key={tag} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
              {tag}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
})
