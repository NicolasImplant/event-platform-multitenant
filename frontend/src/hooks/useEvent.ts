import { useQuery } from '@tanstack/react-query'
import { eventService } from '@/services'

export const EVENT_QUERY_KEY = 'event'

export function useEvent(id: string) {
  return useQuery({
    queryKey: [EVENT_QUERY_KEY, id],
    queryFn: () => eventService.getById(id),
    enabled: !!id,
  })
}
