import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui'
import type { EventStatus } from '@/types'

interface EventSearchProps {
  onSearch: (q: string, status?: EventStatus) => void
}

export function EventSearch({ onSearch }: EventSearchProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<EventStatus | ''>('')

  // Debounce: espera 300 ms antes de llamar onSearch
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(query, (status as EventStatus) || undefined)
    }, 300)
    return () => clearTimeout(timer)
  }, [query, status, onSearch])

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="flex-1">
        <Input
          label={t('events.search')}
          placeholder={t('events.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          type="search"
          id="event-search"
        />
      </div>

      <div className="flex flex-col gap-1 sm:w-52">
        <label htmlFor="status-filter" className="text-sm font-medium text-gray-700">
          {t('events.filterByStatus')}
        </label>
        <select
          id="status-filter"
          value={status}
          onChange={(e) => setStatus(e.target.value as EventStatus | '')}
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">{t('events.allStatuses')}</option>
          <option value="draft">{t('events.status.draft')}</option>
          <option value="published">{t('events.status.published')}</option>
          <option value="full">{t('events.status.full')}</option>
          <option value="cancelled">{t('events.status.cancelled')}</option>
          <option value="finished">{t('events.status.finished')}</option>
        </select>
      </div>
    </div>
  )
}
