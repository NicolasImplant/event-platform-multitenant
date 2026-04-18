import { useQuery } from '@tanstack/react-query'
import { eventService } from '@/services'
import type { EventSearchParams } from '@/types'

export const EVENTS_QUERY_KEY = 'events'

export function useEvents(params: EventSearchParams = {}) {
  return useQuery({
    queryKey: [EVENTS_QUERY_KEY, params],
    queryFn: () => eventService.list(params),
    placeholderData: (prev) => prev,
  })
}
