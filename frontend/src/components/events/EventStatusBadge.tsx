import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui'
import type { EventStatus } from '@/types'

type BadgeVariant = 'blue' | 'green' | 'red' | 'yellow' | 'gray' | 'purple'

const STATUS_VARIANT: Record<EventStatus, BadgeVariant> = {
  draft: 'gray',
  published: 'green',
  full: 'yellow',
  cancelled: 'red',
  finished: 'purple',
}

interface EventStatusBadgeProps {
  status: EventStatus
}

export function EventStatusBadge({ status }: EventStatusBadgeProps) {
  const { t } = useTranslation()
  return (
    <Badge variant={STATUS_VARIANT[status] ?? 'gray'}>
      {t(`events.status.${status}`)}
    </Badge>
  )
}
