import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { sessionService } from '@/services'
import { getErrorMessage } from '@/services/http'
import type { SessionCreate, SessionUpdate } from '@/types'

export const SESSIONS_QUERY_KEY = 'sessions'

export function useSessions(eventId: string) {
  return useQuery({
    queryKey: [SESSIONS_QUERY_KEY, eventId],
    queryFn: () => sessionService.list(eventId),
    enabled: !!eventId,
  })
}

function useInvalidateSessions(eventId: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: [SESSIONS_QUERY_KEY, eventId] })
  }
}

export function useCreateSession(eventId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateSessions(eventId)

  return useMutation({
    mutationFn: (data: SessionCreate) => sessionService.create(eventId, data),
    onSuccess: () => {
      toast.success(t('sessions.createSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useUpdateSession(eventId: string, sessionId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateSessions(eventId)

  return useMutation({
    mutationFn: (data: SessionUpdate) => sessionService.update(eventId, sessionId, data),
    onSuccess: () => {
      toast.success(t('sessions.updateSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useDeleteSession(eventId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateSessions(eventId)

  return useMutation({
    mutationFn: (sessionId: string) => sessionService.delete(eventId, sessionId),
    onSuccess: () => {
      toast.success(t('sessions.deleteSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}
