import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Modal, Spinner } from '@/components/ui'
import { eventService } from '@/services'
import { formatDate } from '@/lib/utils'
import { RegistrationStatus } from '@/types'

interface AttendeesModalProps {
  open: boolean
  onClose: () => void
  eventId: string
  eventTitle: string
}

export function AttendeesModal({ open, onClose, eventId, eventTitle }: AttendeesModalProps) {
  const { t } = useTranslation()

  const { data = [], isLoading } = useQuery({
    queryKey: ['attendees', eventId],
    queryFn: () => eventService.attendees(eventId),
    enabled: open && !!eventId,
  })

  const confirmed = data.filter((r) => r.status === RegistrationStatus.CONFIRMED)
  const cancelled = data.filter((r) => r.status === RegistrationStatus.CANCELLED)

  return (
    <Modal open={open} onClose={onClose} title={`${t('events.attendeesList')} — ${eventTitle}`} size="lg">
      {isLoading ? (
        <div className="flex justify-center py-8" role="status">
          <Spinner size="lg" />
        </div>
      ) : data.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">{t('events.noAttendees')}</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex gap-4 text-sm text-gray-600">
            <span className="font-medium text-green-700">
              {t('registrations.status.confirmed')}: {confirmed.length}
            </span>
            <span className="text-red-600">
              {t('registrations.status.cancelled')}: {cancelled.length}
            </span>
          </div>
          <ul className="max-h-80 overflow-y-auto flex flex-col gap-2 pr-1">
            {data.map((reg) => (
              <li
                key={reg.id}
                className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 text-sm"
              >
                <span className="font-mono text-xs text-gray-500">{reg.user_id.slice(0, 8)}…</span>
                <span className="text-xs text-gray-400">{formatDate(reg.created_at)}</span>
                <span
                  className={
                    reg.status === RegistrationStatus.CONFIRMED
                      ? 'text-xs font-semibold text-green-600'
                      : 'text-xs font-semibold text-red-500'
                  }
                >
                  {t(`registrations.status.${reg.status}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  )
}
